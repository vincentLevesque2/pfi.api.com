import { createClient } from 'redis';

const Redis = {

    client : undefined,

    connect : async () => {

        if (Redis.client && Redis.client.isOpen) {
            return true;
        }

        Redis.client = createClient({
            url: 'redis://127.0.0.1:6379'
        });

        Redis.client.on('error', (err) => {
            console.error('Redis Client Error:', err);
        });

        await Redis.client.connect();
        console.log('Connected to Memurai!');
        
    },
   
    set : async (key, value) => {

        await Redis.client.set(key, value);

    },

    // expire in seconds
    setEx : async (key, value, expire) => {

        await Redis.client.setEx(key, parseInt(expire), value);

    },

    exists : async (key) => {

        const exists = await Redis.client.exists(key);
        return exists === 1; 

    },

    get : async (key) => {
        
        const value = await Redis.client.get(key);
        return value;

    },

    delete : async (key) => {
        
        await Redis.client.get(key);

    },

    disconnect : async () => {
        
        await Redis.client.quit();

    }, 

};

export default Redis;

