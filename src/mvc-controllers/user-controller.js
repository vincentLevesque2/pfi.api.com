import { ResponseManager } from '#tools/response-magager.js';
import UserModel from "#mvc-models/user-model.js";
import UserView from '#mvc-views/user-view.js';
import { ErrorTypes } from '#tools/error-types.js';

import Validator from '#tools/validator.js';
import PROBLEMS from '#configurations/problems.js';
import parseBody from '#tools/parse-body.js';
import AuthenticationManager from '#tools/authentication-manager.js';

import { ROLES, VALIDATOR_TYPES, UPLOAD_LIMIT, LOGO_ALLOWED_TYPES } from '#configurations/constants.js';
import parseMultipart from '#tools/parse-multipart.js';
import FileManager from '#tools/file-manager.js';
import { FOLDERS } from '#configurations/folders.js';
const VALID_ROLES = Object.values(ROLES);

// Convertit true/'true'/1/'1' -> 1, false/'false'/0/'0' -> 0, sinon undefined
const toRevoked = (value) => {
    if (value === true || value === 'true' || value === 1 || value === '1') return 1;
    if (value === false || value === 'false' || value === 0 || value === '0') return 0;
    return undefined;
};

// Lecture du corps JSON / urlencoded. Retourne false si le JSON est invalide.
const readBody = async (req, res) => {
    try {
        await parseBody(req, res);
        return true;
    } catch (err) {
        if (err instanceof SyntaxError) {
            ResponseManager.problem(req, res, PROBLEMS.VALIDATION_FAILED, "Invalid JSON body.");
            return false;
        }
        throw err;
    }
};

const sendValidationProblem = (req, res, errors) => {
    ResponseManager.problem(req, res, PROBLEMS.VALIDATION_FAILED,
        "Fields are missing or values are invalid.",
        { errors }
    );
};

const handleCommonErrors = (req, res, err) => {

    if (err instanceof ErrorTypes.DuplicateEntryError) {
        ResponseManager.problem(req, res, PROBLEMS.DUPLICATE,
            "User with email '" + res.locals.body?.email + "' already exists."
        );
        return true;
    }

    if (err instanceof ErrorTypes.DatabaseError) {
        ResponseManager.problem(req, res, PROBLEMS.SERVICE_UNAVAILABLE, "Service Unavailable");
        return true;
    }

    return false;
};


const UserController = {

    // GET /users  (showAll)
    index: async (req, res) => {

        try {

            const allowedColumns = ['id', 'email', 'role', 'revoked'];
            const allowedOrders = ['asc', 'desc'];            
            let sortData = {};

            const query = res.locals.url.query ?? {};
            
            if (Object.hasOwn(query, 'sort') && allowedColumns.includes(query.sort)) {
                const value = Object.hasOwn(query, 'order') && allowedOrders.includes(query.order) ? query.order : 'asc';
                sortData[query.sort] = value;
            }

            const users = await UserModel.selectAll(sortData);

            ResponseManager.send(req, res, 200, UserView.collection(users));
            return true;

        } catch (err) {
            
            if (handleCommonErrors(req, res, err)) return false;
            throw err;
        
        }        

    },

    // GET /users/:id
    show: async (req, res) => {

        try {

            const id = res.locals.url.params.id;
            const user = await UserModel.selectById(id);
            
            if (user) {
                ResponseManager.send(req, res, 200, UserView.single(user));
                return true;
            }

            ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "User does not exists.");
            return false;

        } catch (err) {
            
            if (handleCommonErrors(req, res, err)) return false;
            throw err;
        
        }        
        
    },

    // POST 
    create: async (req, res) => {

        try {

            // Dépôt des données dans res.locals.body et res.locals.files
            await parseMultipart(req, res, UPLOAD_LIMIT, LOGO_ALLOWED_TYPES, FOLDERS.TMP);

        } catch (err) {

            if (err instanceof ErrorTypes.MimeTypeError) {
                //juste avif et webp
                ResponseManager.problem(req, res, PROBLEMS.UNSUPPORTED_MEDIA_TYPE,
                    err.message + ' Allowed types: ' + LOGO_ALLOWED_TYPES.join(', ') + '.'
                );

                return false;

            }

            if (err instanceof ErrorTypes.FileSizeError) {

                ResponseManager.problem(req, res, PROBLEMS.CONTENT_TOO_LARGE,
                    err.message
                );

                return false;

            }

            throw err;

        }

        try {

            const user = res.locals.body;
            user.logo = res.locals.files.logo?.tempFilename ?? null; // guid pour pas ecraser

            const errors = Validator.validate(user, {
                logo:     { required: true, type: VALIDATOR_TYPES.STRING },
                company_name:     { required: true, type: VALIDATOR_TYPES.STRING },
                email:    { required: true, type: VALIDATOR_TYPES.STRING },
                password: { required: true, type: VALIDATOR_TYPES.STRING }, 
            });


            if (Object.keys(errors).length > 0) {
                await FileManager.deleteRequestTempFiles(FOLDERS.TMP, res.locals.files)
                sendValidationProblem(req, res, errors);
                return false;
            }

            await FileManager.move(FOLDERS.TMP, res.locals.files.logo.tempFilename, FOLDERS.PUBLIC, res.locals.files.logo.tempFilename); // guid pour pas ecraser

            const passHash = await AuthenticationManager.hashPassword(user.password);
            //force à client les admin c'est damns la bd
            const role = ROLES.CLIENT;

            // clé juste en hash dans la bd
            // la clé pas hash renvoyé une fois dans le body..apres elle est perdu
            const apiKey = AuthenticationManager.generateApiKey('api_sk_dev');
            const apiKeyHash = AuthenticationManager.hashKey(apiKey);

            const id = await UserModel.insertOne(user.email, passHash, role, apiKeyHash,user.company_name, user.logo );

            res.setHeader('Location', res.locals.url.path + '/' + id);
            
            //renvoie avec la clé
            ResponseManager.send(req, res, 201, {
                ...UserView.single({ id, email: user.email, role, revoked: 0, company_name: user.company_name, logo: user.logo }),
                apiKey
            });
            return true;

        } catch (err) {
            if (handleCommonErrors(req, res, err)) return false;
            throw err;
        
        }        

    },

    // DELETE /users/:id
    destroy: async (req, res) => {

        try {

            const id = res.locals.url.params.id;
            const success = await UserModel.deleteById(id);
            
            if (success) {
                ResponseManager.send(req, res, 204, {});
                return true;
            }

            ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "User does not exists.");
            return false;

        } catch (err) {
            
            if (handleCommonErrors(req, res, err)) return false;
            throw err;
        
        }        
        
    },

    // PUT 
    update: async (req, res) => {

        try {

            // Dépôt des données dans res.locals.body et res.locals.files
            await parseMultipart(req, res, UPLOAD_LIMIT, LOGO_ALLOWED_TYPES, FOLDERS.TMP);

        } catch (err) {

            if (err instanceof ErrorTypes.MimeTypeError) {
                //juste avif et webp
                ResponseManager.problem(req, res, PROBLEMS.UNSUPPORTED_MEDIA_TYPE,
                    err.message + ' Allowed types: ' + LOGO_ALLOWED_TYPES.join(', ') + '.'
                );

                return false;

            }

            if (err instanceof ErrorTypes.FileSizeError) {

                ResponseManager.problem(req, res, PROBLEMS.CONTENT_TOO_LARGE,
                    err.message
                );

                return false;

            }

            throw err;

        }

        try {

            const id = res.locals.url.params.id;
            const user = res.locals.body;
            user.logo = res.locals.files.logo?.tempFilename ?? null;

            const errors = Validator.validate(user, {
                company_name:    { required: true, type: VALIDATOR_TYPES.STRING },
                logo:    { required: true, type: VALIDATOR_TYPES.STRING },
                email:    { required: true, type: VALIDATOR_TYPES.STRING },
                password: { required: true, type: VALIDATOR_TYPES.STRING },
                revoked:  { required: true, type: VALIDATOR_TYPES.INTEGER }
            });

            // On regarde si revoked est entre 1 et 0
            if (errors.revoked === undefined && toRevoked(user.revoked) === undefined) {
                errors.revoked = { allowed: [0, 1] };
            }


            if (Object.keys(errors).length > 0) {
                await FileManager.deleteRequestTempFiles(FOLDERS.TMP, res.locals.files)
                sendValidationProblem(req, res, errors);
                return false;
            }
            
            const existingUser = await UserModel.selectById(id);
            if(existingUser == null){
                await FileManager.deleteRequestTempFiles(FOLDERS.TMP, res.locals.files);
                ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "User does not exists.");
                return false;
            }
            await FileManager.move(FOLDERS.TMP, res.locals.files.logo.tempFilename, FOLDERS.PUBLIC, res.locals.files.logo.tempFilename); // guid pour pas ecraser
            const passHash = await AuthenticationManager.hashPassword(user.password);

            const success = await UserModel.updateById(id, user.email, passHash, toRevoked(user.revoked), user.company_name, user.logo);
            
            if (success) {
                ResponseManager.send(req, res, 204, {});
                return true;
            }

            ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "User does not exists.");
            return false;

        } catch (err) {
            
            if (handleCommonErrors(req, res, err)) return false;
            throw err;
        
        }        
        
    },

    // PATCH 
    modify: async (req, res) => {

        if (!await readBody(req, res)) return false;

        try {

            const id = res.locals.url.params.id;
            const data = res.locals.body;

            // pas de role ici, il peut pas changer
            const allowedFields = ['email', 'password', 'company_name', 'revoked'];

            // Validation des champs présents seulement 
            const errors = Validator.validate(data, {
                email:        { type: VALIDATOR_TYPES.STRING },
                password:     { type: VALIDATOR_TYPES.STRING },
                company_name: { type: VALIDATOR_TYPES.STRING },
                revoked:      { type: VALIDATOR_TYPES.INTEGER }
            });

            // si il envoie role on refuse
            if (Object.hasOwn(data, 'role')) errors.role = { immutable: true };

            // On regarde si revoked est entre 1 et 0 comme le put
            if (Object.hasOwn(data, 'revoked') && errors.revoked === undefined && toRevoked(data.revoked) === undefined) {
                errors.revoked = { allowed: [0, 1] };
            }

            if (Object.hasOwn(data, 'email') && data.email === '') errors.email = { required: true };
            if (Object.hasOwn(data, 'password') && data.password === '') errors.password = { required: true };
            if (Object.hasOwn(data, 'company_name') && data.company_name === '') errors.company_name = { required: true };

            if (Object.keys(errors).length > 0) {
                sendValidationProblem(req, res, errors);
                return false;
            }

            // on met juste les bonnes colonnes de la bd
            // la requete sql est dynamique donc on controle les cles
            const cleanData = {};

            if (Object.hasOwn(data, 'email'))    cleanData.email = data.email;
            if (Object.hasOwn(data, 'company_name')) cleanData.company_name = data.company_name;
            if (Object.hasOwn(data, 'revoked'))  cleanData.revoked = toRevoked(data.revoked);
            if (Object.hasOwn(data, 'password')) cleanData.pass_hash = await AuthenticationManager.hashPassword(data.password);

            if (Object.keys(cleanData).length === 0) {
                ResponseManager.problem(req, res, PROBLEMS.VALIDATION_FAILED,
                    "At least one of these fields is required: " + allowedFields.join(', ') + "."
                );
                return false;
            }

            const success = await UserModel.modifyById(id, cleanData);
            
            if (success) {
                ResponseManager.send(req, res, 204, {});
                return true;
            }

            ResponseManager.problem(req, res, PROBLEMS.NOT_FOUND, "User does not exists.");
            return false;

        } catch (err) {
            
            if (handleCommonErrors(req, res, err)) return false;
            throw err;
        
        }        
        
    }

};

export default UserController;
