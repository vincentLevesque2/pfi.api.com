import AuthController from '#mvc-controllers/auth-controller.js';

export const authRoutes = [

    // user+password session (jeton JWT) pour cookie HTTPS
    { pattern: '/auth/jwtcookie/login', method: 'POST', handler: AuthController.jwtCookieLogin,
        authentication: false
    },

    { pattern: '/auth/jwtcookie/logout', method: 'POST', handler: AuthController.jwtCookieLogout,
        authentication: false
    },    
    
];

