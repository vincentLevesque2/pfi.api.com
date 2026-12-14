import { ResponseManager } from '#tools/response-magager.js';
import ComboModel from "#mvc-models/combo-model.js";
import ComboView from '#mvc-views/combo-view.js';
import { ErrorTypes } from '#tools/error-types.js';

import Validator from '#tools/validator.js';
import PROBLEMS from '#configurations/problems.js';
import parseBody from '#tools/parse-body.js';

// Pour téléversements de fichiers (meme chose que product)
import parseMultipart from '#tools/parse-multipart.js';
import FileManager from '#tools/file-manager.js';
import { UPLOAD_LIMIT, UPLOAD_ALLOWED_TYPES, VALIDATOR_TYPES } from '#configurations/constants.js';
import { FOLDERS } from '#configurations/folders.js';


// regles de validation communes au POST et au PUT
const comboRules = {
    nom:              { required: true, type: VALIDATOR_TYPES.STRING },
    image:            { required: true, type: VALIDATOR_TYPES.STRING },
    prix:             { required: true, type: VALIDATOR_TYPES.FLOAT, min: 1 },
    points:           { required: true, type: VALIDATOR_TYPES.INTEGER, min: 1 },
    listeDesProduits: { required: true, type: VALIDATOR_TYPES.STRING },
    categorie:        { required: true, type: VALIDATOR_TYPES.STRING }
};

// lecture du multipart (POST et PUT). Retourne false si une erreur a deja ete envoyee
const readMultipart = async (req, res) => {

    try {

        // Dépôt des données dans res.locals.body et res.locals.files
        await parseMultipart(req, res, UPLOAD_LIMIT, UPLOAD_ALLOWED_TYPES, FOLDERS.TMP);
        return true;

    } catch (err) {

        if (err instanceof ErrorTypes.MimeTypeError) {
            ResponseManager.problem(req, res, PROBLEMS.UNSUPPORTED_MEDIA_TYPE, err.message);
            return false;
        }

        if (err instanceof ErrorTypes.FileSizeError) {
            ResponseManager.problem(req, res, PROBLEMS.CONTENT_TOO_LARGE, err.message);
            return false;
        }

        throw err;

    }

};

const handleCommonErrors = (req, res, err) => {

    if (err instanceof ErrorTypes.DuplicateEntryError) {
        ResponseManager.problem(req, res, PROBLEMS.DUPLICATE,
            "Combo with name '" + res.locals.body?.nom + "' already exists."
        );
        return true;
    }

    if (err instanceof ErrorTypes.DatabaseError) {
        ResponseManager.problem(req, res, PROBLEMS.SERVICE_UNAVAILABLE, "Service Unavailable");
        return true;
    }

    return false;
};


// lit le filtre et le tri de l'url, partage entre index et indexV2
const readIndexQuery = (res) => {

    const allowedColumns = ['nom', 'prix', 'points', 'categorie'];
    const allowedOrders = ['asc', 'desc'];
    const filterData = {};
    const sortData = {};

    const query = res.locals.url.query ?? {};

    // filtre par categorie
    if (Object.hasOwn(query, 'categorie') && query.categorie !== '') {
        filterData.categorie = query.categorie;
    }

    // tri sur une colonne
    if (Object.hasOwn(query, 'sort') && allowedColumns.includes(query.sort)) {
        const value = Object.hasOwn(query, 'order') && allowedOrders.includes(query.order) ? query.order : 'asc';
        sortData[query.sort] = value;
    }

    return { filterData, sortData };

};


const ComboController = {

    // GET /combos?categorie=xxx&sort=prix&order=desc
    index: async (req, res) => {

        try {

            const { filterData, sortData } = readIndexQuery(res);

            const combos = await ComboModel.selectAll(filterData, sortData);

            ResponseManager.send(req, res, 200, ComboView.collection(combos));
            return true;

        } catch (err) {

            if (handleCommonErrors(req, res, err)) return false;
            throw err;

        }

    },

    // GET /combos/:id
    show: async (req, res) => {

        try {

            const id = res.locals.url.params.id;
            const combo = await ComboModel.selectById(id);

            if (combo) {
                ResponseManager.send(req, res, 200, ComboView.single(combo));
                return true;
            }

            ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "Combo does not exists.");
            return false;

        } catch (err) {

            if (handleCommonErrors(req, res, err)) return false;
            throw err;

        }

    },

    

    
    indexV2: async (req, res) => {

        try {

            const { filterData, sortData } = readIndexQuery(res);

            const combos = await ComboModel.selectAll(filterData, sortData);

            ResponseManager.send(req, res, 200, ComboView.collectionV2(combos));
            return true;

        } catch (err) {

            if (handleCommonErrors(req, res, err)) return false;
            throw err;

        }

    },

    
    showV2: async (req, res) => {

        try {

            const id = res.locals.url.params.id;
            const combo = await ComboModel.selectById(id);

            if (combo) {
                ResponseManager.send(req, res, 200, ComboView.singleV2(combo));
                return true;
            }

            ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "Combo does not exists.");
            return false;

        } catch (err) {

            if (handleCommonErrors(req, res, err)) return false;
            throw err;

        }

    },

    // POST 
    create: async (req, res) => {

        if (!await readMultipart(req, res)) return false;

        try {

            const combo = res.locals.body;
            combo.image = res.locals.files.picture?.filename ?? null;

            const errors = Validator.validate(combo, comboRules);

            if (Object.keys(errors).length > 0) {

                // Supprimer les fichiers temporaires
                await FileManager.deleteRequestTempFiles(FOLDERS.TMP, res.locals.files);

                ResponseManager.problem(req, res, PROBLEMS.VALIDATION_FAILED,
                    "Fields are missing or values are invalid.",
                    { errors }
                );
                return false;

            }

            // guid pour pas ecraser, le nom original reste dans image
            combo.imageGUID = res.locals.files.picture.tempFilename;
            await FileManager.move(FOLDERS.TMP, combo.imageGUID, FOLDERS.PUBLIC, combo.imageGUID);

            const id = await ComboModel.insertOne(combo.nom, combo.image, combo.imageGUID, combo.prix, combo.points, combo.listeDesProduits, combo.categorie);

            res.setHeader('Location', res.locals.url.path + '/' + id);

            ResponseManager.send(req, res, 201, ComboView.single({ id, ...combo }));
            return true;

        } catch (err) {

            if (handleCommonErrors(req, res, err)) return false;
            throw err;

        }

    },

    // DELETE 
    destroy: async (req, res) => {

        try {

            const id = res.locals.url.params.id;
            const success = await ComboModel.deleteById(id);

            if (success) {
                ResponseManager.send(req, res, 204, {});
                return true;
            }

            ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "Combo does not exists.");
            return false;

        } catch (err) {

            if (handleCommonErrors(req, res, err)) return false;
            throw err;

        }

    },

    // PUT 
    update: async (req, res) => {

        if (!await readMultipart(req, res)) return false;

        try {

            const id = res.locals.url.params.id;
            const combo = res.locals.body;
            combo.image = res.locals.files.picture?.filename ?? null;

            const errors = Validator.validate(combo, comboRules);

            if (Object.keys(errors).length > 0) {

                await FileManager.deleteRequestTempFiles(FOLDERS.TMP, res.locals.files);

                ResponseManager.problem(req, res, PROBLEMS.VALIDATION_FAILED,
                    "Fields are missing or values are invalid.",
                    { errors }
                );
                return false;

            }

            // on regarde si le combo existe avant de deplacer le fichier
            const existingCombo = await ComboModel.selectById(id);
            if (existingCombo == null) {
                await FileManager.deleteRequestTempFiles(FOLDERS.TMP, res.locals.files);
                ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "Combo does not exists.");
                return false;
            }

            // guid pour pas ecraser
            combo.imageGUID = res.locals.files.picture.tempFilename;
            await FileManager.move(FOLDERS.TMP, combo.imageGUID, FOLDERS.PUBLIC, combo.imageGUID);

            const success = await ComboModel.updateById(id, combo.nom, combo.image, combo.imageGUID, combo.prix, combo.points, combo.listeDesProduits, combo.categorie);

            if (success) {
                ResponseManager.send(req, res, 204, {});
                return true;
            }

            ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "Combo does not exists.");
            return false;

        } catch (err) {

            if (handleCommonErrors(req, res, err)) return false;
            throw err;

        }

    },

    // PATCH 
    modify: async (req, res) => {

        try {
            await parseBody(req, res);
        } catch (err) {
            if (err instanceof SyntaxError) {
                ResponseManager.problem(req, res, PROBLEMS.VALIDATION_FAILED, "Invalid JSON body.");
                return false;
            }
            throw err;
        }

        try {

            const id = res.locals.url.params.id;
            const data = res.locals.body ?? {};

            // pas d'image ici, le fichier passe juste par le put
            const allowedFields = ['nom', 'prix', 'points', 'listeDesProduits', 'categorie'];

            // Validation des champs présents seulement
            const errors = Validator.validate(data, {
                nom:              { type: VALIDATOR_TYPES.STRING },
                prix:             { type: VALIDATOR_TYPES.FLOAT, min: 1 },
                points:           { type: VALIDATOR_TYPES.INTEGER, min: 1 },
                listeDesProduits: { type: VALIDATOR_TYPES.STRING },
                categorie:        { type: VALIDATOR_TYPES.STRING }
            });

            // un champ texte envoye vide = erreur
            for (const field of ['nom', 'listeDesProduits', 'categorie']) {
                if (Object.hasOwn(data, field) && data[field] === '') errors[field] = { required: true };
            }

            if (Object.keys(errors).length > 0) {
                ResponseManager.problem(req, res, PROBLEMS.VALIDATION_FAILED,
                    "Fields are missing or values are invalid.",
                    { errors }
                );
                return false;
            }

            // on met juste les bonnes colonnes de la bd
            // la requete sql est dynamique donc on controle les cles
            const cleanData = {};

            for (const field of allowedFields) {
                if (Object.hasOwn(data, field)) cleanData[field] = data[field];
            }

            if (Object.keys(cleanData).length === 0) {
                ResponseManager.problem(req, res, PROBLEMS.VALIDATION_FAILED,
                    "At least one of these fields is required: " + allowedFields.join(', ') + "."
                );
                return false;
            }

            const success = await ComboModel.modifyById(id, cleanData);

            if (success) {
                ResponseManager.send(req, res, 204, {});
                return true;
            }

            ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "Combo does not exists.");
            return false;

        } catch (err) {

            if (handleCommonErrors(req, res, err)) return false;
            throw err;

        }

    }

};

export default ComboController;
