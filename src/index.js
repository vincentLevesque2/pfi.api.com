import http from 'node:http';

import handleCORS from '#middlewares/handle-cors.js';
import setDefaultHeaders from '#middlewares/set-default-headers.js';
import parseUrl from '#middlewares/parse-url.js';
import matchRoute from '#middlewares/match-route.js';
import validateKey from '#middlewares/validate-key.js';
import validateJWTCookie from '#middlewares/validate-jwt-cookie.js';
import authorizeUser from '#middlewares/authorize-user.js';
import validateParams from '#middlewares/validate-params.js';
import { middlewarePipeline } from '#tools';

import Redis from '#tools/redis.js';

const PORT = 3010;

const server = http.createServer();

server.on('request', async (req, res) => {
        
    res.locals = {
        requestID: crypto.randomUUID(),
        url: {},
        route: {}
    };

    try {

        if (! await middlewarePipeline(req, res, 
            [
                handleCORS,
                setDefaultHeaders,
                parseUrl,
                matchRoute,
                validateParams,
                validateJWTCookie,
                validateKey,
                authorizeUser
            ]
        )) return;    
        
         await Redis.connect();
          
        if (!await res.locals.route.handler(req, res)) return;                      

    } catch (err) {

        // Ici pas besoin de ResponseManager.problem
        console.log(err.message);
        res.statusCode = 500;
        res.setHeader('Content-Type', 'text/plain'); 
        res.end('Internal Server Error');
        return;

    }
    
});


/*
SERVER ERROR CODES
==================

Code            Meaning
------------    ------------------------------------
EADDRINUSE      Port already in use
EACCES          Permission denied (ports below 1024 require root)
ECONNRESET      Client forcibly closed the connection
ETIMEDOUT       Connection timed out
 */

server.on('error',  (err) => {
    console.log(err);
});

server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
