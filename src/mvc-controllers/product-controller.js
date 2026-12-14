import { ResponseManager } from '#tools/response-magager.js';
import ProductModel from "#mvc-models/product-model.js";
import ProductView from '#mvc-views/product-view.js';
import { ErrorTypes } from '#tools/error-types.js';

import Validator from '#tools/validator.js';
import PROBLEMS from '#configurations/problems.js';

import Joi from 'joi';
import parseBody from '#tools/parse-body.js';

// Pour téléversements de fichiers
import parseMultipart from '#tools/parse-multipart.js';
import FileManager from '#tools/file-manager.js';
import {UPLOAD_LIMIT, UPLOAD_ALLOWED_TYPES, VALIDATOR_TYPES} from '#configurations/constants.js';
import {FOLDERS} from '#configurations/folders.js'

import Redis from '#tools/redis.js';
import { REDIS_KEYS } from '#configurations/constants.js';


const ProductController = {

    index: async (req, res) => {

        try {

            const allowedColumns = ['nom', 'prix', 'points', 'categorie'];
            const allowedOrders = ['asc', 'desc'];            
            let sortData = {};
            const filterData = {};

            const query = res.locals.url.query ?? {};

            // filtre par categorie
            if (Object.hasOwn(query, 'categorie') && query.categorie !== '') {
                filterData.categorie = query.categorie;
            }
            
            if (Object.hasOwn(query, 'sort') && allowedColumns.includes(query.sort)) {

                const value = Object.hasOwn(query, 'order') && allowedOrders.includes(query.order) ? query.order : 'asc';
                sortData[query.sort] = value;

            }

            // la cle redis inclut le filtre, sinon on recevrait la liste d'une autre categorie
            const keyWithSort = REDIS_KEYS.PRODUCTS.name + '_' + Object.entries(sortData).map(([key, val]) => `${key}-${val}`).join("_")
                + '_cat-' + (filterData.categorie ?? 'all');

            let products = undefined;

            const exists = await Redis.exists(keyWithSort);

            if (exists) {

                const jsonString = await Redis.get(keyWithSort);
                products = JSON.parse(jsonString);

            } else {

                products = await ProductModel.selectAll(sortData, filterData);
                await Redis.setEx(keyWithSort, JSON.stringify(products), REDIS_KEYS.PRODUCTS.expire);

            }

            ResponseManager.send(req, res, 200, ProductView.collection(products));

            return true;

        } catch (err) {
            
            // Something whent wrong with the database query. 
            // Check the error code to determine what happened.
            
            if (err instanceof ErrorTypes.DatabaseError) {
                
                res.statusCode = 503;
                res.setHeader('Content-Type', 'text/plain');
                res.end('Service Unavailable');
                return false;

            }            

            throw err;
        
        }        

    },

    show: async (req, res) => {

        try {

            const id = res.locals.url.params.id;

            const product = await ProductModel.selectById(id);
            
            if (product) {
                ResponseManager.send(req, res, 200, ProductView.single(product));
                return true;
            }

            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain');
            res.end('Ressouce does not exists');
            return false;

        } catch (err) {
            
            // Something whent wrong with the database query. 
            // Check the error code to determine what happened.
            
            if (err instanceof ErrorTypes.DatabaseError) {
                
                res.statusCode = 503;
                res.setHeader('Content-Type', 'text/plain');
                res.end('Service Unavailable');
                return false;

            }

            throw err;
        
        }        
        
    },

    create: async (req, res) => {

        try {

            // Dépôt des données dans res.locals.body et res.locals.files
            await parseMultipart(req, res, UPLOAD_LIMIT, UPLOAD_ALLOWED_TYPES, FOLDERS.TMP);

        } catch (err) {

            if (err instanceof ErrorTypes.MimeTypeError) {
                
                ResponseManager.problem(req, res, PROBLEMS.UNSUPPORTED_MEDIA_TYPE,
                    err.message // ajouter les types acceptés
                );

                return false;

            }

            if (err instanceof ErrorTypes.FileSizeError) {
                
                ResponseManager.problem(req, res, PROBLEMS.CONTENT_TOO_LARGE,
                    err.message // ajouter les contraintes
                );

                return false;

            }

            throw err;

        }

        
        try {

            const product = res.locals.body;
            product.image = res.locals.files.picture?.filename ?? null;
            
            const err = Validator.validate(product, {

                nom: { required: true, type: VALIDATOR_TYPES.STRING },
                image: { required: true, type: VALIDATOR_TYPES.STRING },
                prix: { required: true, type: VALIDATOR_TYPES.FLOAT, min: 1 },
                points: { required: true, type: VALIDATOR_TYPES.INTEGER, min: 1 },
                description: { required: true, type: VALIDATOR_TYPES.STRING },
                categorie: { required: true, type: VALIDATOR_TYPES.STRING }
        


            });

            if(Object.keys(err).length > 0) {

                // Supprimer les fichiers temporaires
                await FileManager.deleteRequestTempFiles(FOLDERS.TMP, res.locals.files);
                
                ResponseManager.problem(req, res, PROBLEMS.VALIDATION_FAILED,
                    "Fields are missing or values are invalid.",
                    {
                        errors : err
                    }
                );

                return false;

            } 

        } catch (err) {

            throw err;

        }


        try{

            // Si le téléversement avait plus d'un fichier nous ferions plusieurs 'move'
            await FileManager.move(FOLDERS.TMP, res.locals.files.picture.tempFilename, FOLDERS.PUBLIC, res.locals.files.picture.filename);
        
        } catch (err) {

            throw err;

        }
        

        try {
            
            const data = res.locals.body;
            data.image = res.locals.files.picture.filename;
            data.imageGUID = res.locals.files.picture.tempFilename;
            //name, picture, price, points, description

            data.id = await ProductModel.insertOne(data.nom, data.image, data.prix, data.points, data.description, data.imageGUID,data.categorie);

            res.setHeader('Location', res.locals.url.path + '/' + data.id);
            
            ResponseManager.send(req, res, 201, ProductView.single(data));

            return true;

        } catch (err) {
            
             if (err instanceof ErrorTypes.DuplicateEntryError) {
                
                ResponseManager.problem(req, res, PROBLEMS.DUPLICATE,
                    "Product with name '" + res.locals.body.nom + "' already exists."
                );
                
                return false;

            }

            // Something whent wrong with the database query. 
            // Check the error code to determine what happened.
            
            if (err instanceof ErrorTypes.DatabaseError) {
                
                ResponseManager.problem(req, res, PROBLEMS.SERVICE_UNAVAILABLE,
                    "Service Unavailable"
                );

                return false;

            }

            throw err;
        
        }        

    },

    destroy: async (req, res) => {

        try {

            const id = res.locals.url.params.id;

            const success = await ProductModel.deleteById(id);
            
            if (success) {
                res.statusCode = 204;
                res.removeHeader('Content-Type');
                res.end();
                return true;
            }

            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain');
            res.end('Ressouce does not exists');
            return false;

        } catch (err) {
            
            // Something whent wrong with the database query. 
            // Check the error code to determine what happened.
            
            if (err instanceof ErrorTypes.DatabaseError) {
                
                res.statusCode = 503;
                res.setHeader('Content-Type', 'text/plain');
                res.end('Service Unavailable');
                return false;

            }

            throw err;
        
        }        
        
    },

    update: async (req, res) => {

        try {

            // Dépôt des données dans res.locals.body et res.locals.files
            await parseMultipart(req, res, UPLOAD_LIMIT, UPLOAD_ALLOWED_TYPES, FOLDERS.TMP);

        } catch (err) {

            if (err instanceof ErrorTypes.MimeTypeError) {
                
                ResponseManager.problem(req, res, PROBLEMS.UNSUPPORTED_MEDIA_TYPE,
                    err.message // ajouter les types acceptés
                );

                return false;

            }

            if (err instanceof ErrorTypes.FileSizeError) {
                
                ResponseManager.problem(req, res, PROBLEMS.CONTENT_TOO_LARGE,
                    err.message // ajouter les contraintes
                );

                return false;

            }

            throw err;

        }

        
        try {

            const product = res.locals.body;
            product.image = res.locals.files.picture?.filename ?? null;
            
            const err = Validator.validate(product, {

                nom: { required: true, type: VALIDATOR_TYPES.STRING },
                image: { required: true, type: VALIDATOR_TYPES.STRING },
                prix: { required: true, type: VALIDATOR_TYPES.FLOAT, min: 1 },
                points: { required: true, type: VALIDATOR_TYPES.INTEGER, min: 1 },
                description: { required: true, type: VALIDATOR_TYPES.STRING},
                categorie: { required: true, type: VALIDATOR_TYPES.STRING }

            });

            if(Object.keys(err).length > 0) {

                // Supprimer les fichiers temporaires
                await FileManager.deleteRequestTempFiles(FOLDERS.TMP, res.locals.files);
                
                ResponseManager.problem(req, res, PROBLEMS.VALIDATION_FAILED,
                    "Fields are missing or values are invalid.",
                    {
                        errors : err
                    }
                );

                return false;

            } 

        } catch (err) {

            throw err;

        }


        /*
        Étape #3
        Traitement supplémentaires sur les fichiers
        Analyse menaces
        Validation de fichier ayant le même nom
        Déplacement des fichiers de 'tmp' à 'public'

        Par simplicité nous allons déposer dans public avec le nom original
        */
        try{

            // Si le téléversement avait plus d'un fichier nous ferions plusieurs 'move'
            await FileManager.move(FOLDERS.TMP, res.locals.files.picture.tempFilename, FOLDERS.PUBLIC, res.locals.files.picture.filename);
        
        } catch (err) {

            throw err;

        }
        

        /*
        Étape #4
        On insère les données dans la BD
        */
        try {

            const data = res.locals.body;
            data.id = res.locals.url.params.id; 
            data.imageGUID = res.locals.files.picture.tempFilename;
            //id, name, picture, price, points, description, imageGUID, categorie

            const success = await ProductModel.updateById(data.id, data.nom, data.image, data.prix, data.points,data.description , data.imageGUID,data.categorie);
            
            if (success) {
                res.statusCode = 204;
                res.removeHeader('Content-Type');
                res.end();
                return true;
            }

            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain');
            res.end('Ressouce does not exists');
            return false;

        } catch (err) {
            
            // Something whent wrong with the database query. 
            // Check the error code to determine what happened.
            
            if (err instanceof ErrorTypes.DuplicateEntryError) {
                
                res.statusCode = 409;
                res.setHeader('Content-Type', 'text/plain');
                res.end("Product with name '" + res.locals.body.nom + "' already exists.");
                return false;

            }

            if (err instanceof ErrorTypes.DatabaseError) {
                
                res.statusCode = 503;
                res.setHeader('Content-Type', 'text/plain');
                res.end('Service Unavailable');
                return false;

            }

            throw err;
        
        }        
        
    },

    modify: async (req, res) => {

        try {

            const id = res.locals.url.params.id;
            
            await parseBody(req,res);
            const data = res.locals.body;

            // on défini la liste des données acceptées
            const allowedFields = ['nom','image','prix','points', 'description', 'categorie'];


            // on créé un nouvel objet avec juste les données acceptées
            // on doit nettoyer les données car la requête SQL sera dynamique
            const cleanData = allowedFields.reduce((acc, field) => {
                if (Object.hasOwn(data, field)) { 
                    acc[field] = data[field];
                }
                return acc;
            }, {});

            // on s'assure qu'au moins une donnée est dans la liste
            const valid = Object.keys(cleanData).some(key => allowedFields.includes(key));

            if (valid) {
                // validation ok

                const success = await ProductModel.modifyById(id, cleanData);
                
                if (success) {
                    res.statusCode = 204;
                    res.removeHeader('Content-Type');
                    res.end();
                    return true;
                }

                res.statusCode = 404;
                res.setHeader('Content-Type', 'text/plain');
                res.end('Ressouce does not exists');
                return false;

            } else {
                // 400

                res.statusCode = 400;
                res.setHeader('Content-Type', 'text/plain');
                res.end("Fields are missing or values are invalid.");
                return false;

            }

        } catch (err) {
            
            // Something whent wrong with the database query. 
            // Check the error code to determine what happened.
            
            if (err instanceof ErrorTypes.DuplicateEntryError) {
                
                res.statusCode = 409;
                res.setHeader('Content-Type', 'text/plain');
                res.end("Product with name '" + res.locals.body.nom + "' already exists.");
                return false;

            }

            if (err instanceof ErrorTypes.DatabaseError) {
                
                res.statusCode = 503;
                res.setHeader('Content-Type', 'text/plain');
                res.end('Service Unavailable');
                return false;

            }

            throw err;
        
        }        
        
    }

};

export default ProductController;