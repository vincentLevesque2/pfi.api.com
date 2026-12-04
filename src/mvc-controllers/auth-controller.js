import PROBLEMS from "#configurations/problems.js";
import { JWT_CONFIG } from "#configurations/env.js";
import { JWT_COOKIE_PARAMS } from "#configurations/constants.js";
import AuthenticationManager from "#tools/authentication-manager.js";
import { ResponseManager } from "#tools/response-magager.js";

const AuthController = {
   
    jwtCookieLogin: async (req, res) => {

        // email/password envoyé avec POST

        // ici on a un exemple de fonction utilitaire qui s'occupe de trouver l'utilisateur
        // au lieu de faire toute la logique dans le contrôleur, c'est mieux organisé
        const user = await AuthenticationManager.authenticateUserByEmail(req, res);

        if (!user) {

            ResponseManager.problem(req, res, PROBLEMS.UNAUTHORIZED,
                "Invalid credentials."
            );

            return false;

        }

        // générer jeton JWT
        const token = AuthenticationManager.generateToken(user.id, user.role, JWT_CONFIG.secret, JWT_COOKIE_PARAMS.expire + 'm');
        
        const cookieHeader = AuthenticationManager.jwtCookieHeader(JWT_COOKIE_PARAMS.name, token, JWT_COOKIE_PARAMS.expire * 60);          
        
        ResponseManager.send(req, res, 204, {},
            {
            'Set-Cookie': cookieHeader
            }
        );

        return true;

    },

    jwtCookieLogout: async (req, res) => {
        
        const cookieHeader = AuthenticationManager.jwtCookieDestroyHeader(JWT_COOKIE_PARAMS.name);          
        
        ResponseManager.send(req, res, 204, {}, 
            {
            'Set-Cookie': cookieHeader
            }
        );

        return true;

    },

    
};

export default AuthController;