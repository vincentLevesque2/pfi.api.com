import ComboController from "#mvc-controllers/combo-controller.js";
import { ROLES } from '#configurations/constants.js';
import { VALIDATOR_TYPES } from "#configurations/constants.js";

const idParam = {
    id: {
        required: true,
        type: VALIDATOR_TYPES.INTEGER,
        min: 1
    }
};

export const comboRoutes = [

    // lecture : admin et client
    {
        pattern: '/combos',
        method: 'GET',
        handler: ComboController.index,
        allow: [ROLES.ADMIN, ROLES.CLIENT]
    },

    {
        pattern: '/combos/:id',
        method: 'GET',
        handler: ComboController.show,
        allow: [ROLES.ADMIN, ROLES.CLIENT],
        validateParams: idParam
    },

    // v2 (maturite 3) : meme chose que la v1 mais avec les liens
    {
        pattern: '/v2/combos',
        method: 'GET',
        handler: ComboController.indexV2,
        allow: [ROLES.ADMIN, ROLES.CLIENT]
    },

    {
        pattern: '/v2/combos/:id',
        method: 'GET',
        handler: ComboController.showV2,
        allow: [ROLES.ADMIN, ROLES.CLIENT],
        validateParams: idParam
    },

    // ecriture : admin seulement
    {
        pattern: '/combos',
        method: 'POST',
        handler: ComboController.create,
        allow: [ROLES.ADMIN]
    },

    {
        pattern: '/combos/:id',
        method: 'DELETE',
        handler: ComboController.destroy,
        allow: [ROLES.ADMIN],
        validateParams: idParam
    },

    {
        pattern: '/combos/:id',
        method: 'PUT',
        handler: ComboController.update,
        allow: [ROLES.ADMIN],
        validateParams: idParam
    },

    {
        pattern: '/combos/:id',
        method: 'PATCH',
        handler: ComboController.modify,
        allow: [ROLES.ADMIN],
        validateParams: idParam
    }

];
