import UserController from "#mvc-controllers/user-controller.js";
import { ROLES } from '#configurations/constants.js';
import { VALIDATOR_TYPES } from "#configurations/constants.js";

const idParam = {
    id: {                
        required: true,
        type: VALIDATOR_TYPES.INTEGER,
        min: 1
    } 
};

export const userRoutes = [
 
    { 
        pattern: '/users',
        method: 'GET',
        handler: UserController.index,
        allow: [ROLES.ADMIN]
    },

    { 
        pattern: '/users/:id',
        method: 'GET',
        handler: UserController.show,
        allow: [ROLES.ADMIN],
        validateParams: idParam
    },

    { 
        pattern: '/users',
        method: 'POST',
        handler: UserController.create,
        allow: [ROLES.ADMIN]
    },

    { 
        pattern: '/users/:id',
        method: 'DELETE',
        handler: UserController.destroy,
        allow: [ROLES.ADMIN],
        validateParams: idParam
    },

    { 
        pattern: '/users/:id',
        method: 'PUT',
        handler: UserController.update,
        allow: [ROLES.ADMIN],
        validateParams: idParam
    },

    { 
        pattern: '/users/:id',
        method: 'PATCH',
        handler: UserController.modify,
        allow: [ROLES.ADMIN],
        validateParams: idParam
    }

];
