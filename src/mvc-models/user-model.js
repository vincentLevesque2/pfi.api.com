import pool from '#services/db.js';
import { handleDBError } from '#tools/handle-db-errors.js';

const UserModel = {

    selectByHash: async (hash) => {
        
        try{
            
            const params = {
                hash
            };

            // const [row] = va extraire la première ligne avec les données
            const [row] = await pool.query("SELECT id, role FROM user WHERE hash = :hash and revoked = 0", params);
            return row; // MariaDB retourne un tableau de résultats

        } catch(err) {

            handleDBError(err);
            
        }  
    },

    selectByEmail: async (email) => {
        
        try{
            
            const params = {
                email
            };

            // const [row] = va extraire la première ligne avec les données
            const [row] = await pool.query("SELECT id, role, pass_hash FROM user WHERE email = :email and revoked = 0", params);
            return row; // MariaDB retourne un tableau de résultats

        } catch(err) {

            handleDBError(err);
            
        }  
    },    

    selectAll: async (sortData) => {

        try {

            let orderBy = '';
            const sort = [];

            for (const [key, value] of Object.entries(sortData)) {
                sort.push(key + ' ' + value.toUpperCase());
            }

            if (sort.length > 0) {
                orderBy = ' ORDER BY ' + sort.join(', ');
            }

            // On passe pas les hash içi
            const query = `SELECT id, email, role, revoked, company_name, logo FROM user` + orderBy;

            const rows = await pool.query(query);
            return rows;

        } catch(err) {

            handleDBError(err);

        }  
    },

    selectById: async (id) => {
        
        try{
            
            const params = {
                id
            };

            const [row] = await pool.query("SELECT id, email, role, revoked, company_name, logo FROM user WHERE id = :id", params);
            return row;

        } catch(err) {

            handleDBError(err);
            
        }  
    },

    insertOne: async (email, passHash, role, hash, companyName, logo) => {

        try {

            const params = {
                email,
                passHash,
                role,
                hash,
                companyName, 
                logo
            };

            const result = await pool.query("INSERT INTO user (email, pass_hash, role, hash, company_name, logo) VALUES (:email, :passHash, :role, :hash, :companyName, :logo)", params);
            return Number(result.insertId);        

        } catch(err) {

            handleDBError(err);

        }  

    },

    deleteById: async (id) => {
        
        try{
            
            const params = {
                id
            };

            const result = await pool.query("DELETE FROM user WHERE id = :id", params);
            return result.affectedRows > 0;

        } catch(err) {

            handleDBError(err);
            
        }  
    },

    updateById: async (id, email, passHash, revoked, company_name, logo) => {

        try {

            const params = {
                id,
                email,
                passHash,
                revoked,
                company_name,
                logo
            };

            const result = await pool.query("UPDATE user SET email = :email, pass_hash = :passHash, revoked = :revoked, company_name = :company_name, logo = :logo WHERE id = :id", params);
            return result.affectedRows > 0;             

        } catch(err) {

            handleDBError(err);

        }  

    },

    modifyById: async (id, data) => {

        const params = {
            id,
            ...data
        };

        try {

            const fields = Object.entries(data)
            .map(([key]) => `${key} = :${key}`)
            .join(', ');

            const query = "UPDATE user SET " + fields + " WHERE id = :id";
            
            const result = await pool.query(query, params);
            return result.affectedRows > 0;        

        } catch(err) {

            handleDBError(err);

        }  

    },
    
};

export default UserModel;
