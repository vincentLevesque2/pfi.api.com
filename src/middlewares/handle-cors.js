const handleCORS = (req, res) => {

    //white list clients domains
    const allowedOrigins = [
        'http://admin.rental-fleet.com:8080',
        'https://admin.rental-fleet.com'
    ];

    const origin = req.headers['origin'];

    // Check if the request origin is in our allowed list
    if (origin && allowedOrigins.includes(origin)) {

        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');

    } else if (!origin) {

        // No origin header = not a browser request (curl, Postman, server-to-server)
        // Allow it through
        res.setHeader('Access-Control-Allow-Origin', '*');

    } else {

        // Use ResponseManager.error ?
        // Origin not allowed
        ResponseManager.problem(req, res, PROBLEMS.FORBIDDEN,
            'CORS policy does not allow access from this origin.'
        );

        return false;

    }

    // Pour les clients qui ne sont pas des navigateurs,
    // voici les méhodes que notre API accepte
    res.setHeader('Allow', 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS');
   
    // Pour les clients qui sont des navigateurs
    
    // Maintenant défini dans la vérification du domaine d'origine
    // res.setHeader('Access-Control-Allow-Origin', '*');
    
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, X-Api-Key');

    // Le client aura droit de lire ces en-têtes non visibles par défaut
    res.setHeader('Access-Control-Expose-Headers', 'Location');

    // Le navigateur gardera en mémoire cache la réponse des pré-validations
    res.setHeader('Access-Control-Max-Age', '86400'); 

    // test
    // const h = res.getHeaders();

    // OPTIONS = pré-validation, on retourne la réponse immédiatement
    if (req.method === 'OPTIONS') {

        res.statusCode = 204;
        res.end();
        return false;

    }

    return true;
    
}

export default handleCORS;