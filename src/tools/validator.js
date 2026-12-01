import { VALIDATOR_TYPES } from "#configurations/constants.js";

const Validator = {

    errors : {},

    addError : (errors, field, type, params) => {

        // Initialise value object
        Validator.errors[field] ??= {};

        Validator.errors[field][type] = params;

    },

    validate: (fields, rules) => {
        
        Validator.errors = {};

        for (const [field, rule] of Object.entries(rules)) {
            
            let value = fields[field];

            if (rule.required && (value === undefined || value === null || value === '')) {
                Validator.addError(Validator.errors, field, 'required', true);
                continue;
            }

            if (value === undefined || value === null) continue; // optional and absent, skip

            if (rule.type === VALIDATOR_TYPES.INTEGER) {
                value = Number(value);
                if (!Number.isInteger(value)) {
                    Validator.addError(Validator.errors, field, VALIDATOR_TYPES.INTEGER, false);
                }
            }

            if (rule.type === VALIDATOR_TYPES.FLOAT) {
                value = Number(value);
                if (!Number.isFinite(value) || Number.isInteger(value)) {
                    Validator.addError(Validator.errors, field, VALIDATOR_TYPES.FLOAT, false);
                }
            }

            if (rule.type === VALIDATOR_TYPES.STRING) {
                if (typeof value !== 'string') {
                    Validator.addError(Validator.errors, field, VALIDATOR_TYPES.STRING, false);
                }
            }

            if (rule.type === VALIDATOR_TYPES.BOOLEAN) {
                // query params and slugs come as strings 'true'/'false'
                // but json can have native true/false
                if (value === 'true'  || value === true)  value = true;
                else if (value === 'false' || value === false) value = false;
                else Validator.addError(Validator.errors, field, VALIDATOR_TYPES.BOOLEAN, false);
            }

            if (rule.min && value < rule.min) {
                Validator.addError(Validator.errors, field, 'min', { limit: rule.min });
            }

            if (rule.max && value > rule.max) {
                Validator.addError(Validator.errors, field, 'max', { limit: rule.max });
            }
        }

        return Validator.errors; // empty = valid
    }

};

export default Validator;