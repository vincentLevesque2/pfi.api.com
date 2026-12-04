import ProductController from '#mvc-controllers/product-controller.js';
import TestController from '#mvc-controllers/test-controller.js';

export const testRoutes = [

    { pattern: '/', method: 'GET', handler: ProductController.index }
    
];