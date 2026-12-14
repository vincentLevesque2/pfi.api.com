import pool from '#services/db.js';
import { handleDBError } from '#tools';

const ProductModel = {

    // filterData = { categorie: 'xxx' } ou {}
    selectAll: async (sortData, filterData = {}) => {

            try {

                const params = {};
                let where = '';

                // filtre par categorie (valeur en parametre, pas dans la requete)
                if (Object.hasOwn(filterData, 'categorie')) {
                    where = ' WHERE categorie = :categorie';//ultise pour filtrer dans les strings
                    params.categorie = filterData.categorie;
                }

                let orderBy = '';
                const sort = [];

                for (const [key, value] of Object.entries(sortData)) {
                sort.push(key + ' ' + value.toUpperCase());
            }

            if(Object.entries(sort).length > 0) {
                orderBy = ' ORDER BY ' + sort.join(', ');
            }
                
                const query = `SELECT id, nom, description, image, prix, points, categorie FROM product` + where + orderBy;

                const rows = await pool.query(query, params);
                
                return rows; // MariaDB retourne un tableau de résultats

            } catch(err) {

                handleDBError(err);

            }  
    },

    selectById: async (id) => {
        
        try{
            
            const params = {
                id
            };

            // const [row] = va extraire la première ligne avec les données
            const [row] = await pool.query("SELECT id, nom, description, image, prix, points, categorie FROM product WHERE id = :id", params);
            return row; // MariaDB retourne un tableau de résultats

        } catch(err) {

            handleDBError(err);
            
        }  
    },

    insertOne: async (name, picture, price, points, description, imageGUID,categorie) => {

        try {

            const params = {
                name,
                picture,
                price, 
                points, 
                description, 
                imageGUID,
                categorie
            };

            const result = await pool.query("insert into product (nom, image, description, prix, points, imageGUID, categorie) values (:name,:picture,:description,:price,:points,:imageGUID,:categorie)", params);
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

            // const [row] = va extraire la première ligne avec les données
            const result = await pool.query("DELETE FROM product WHERE id = :id", params);
            return result.affectedRows > 0; // MariaDB retourne un tableau de résultats

        } catch(err) {

            handleDBError(err);
            
        }  
    },

    updateById: async (id, name, picture, price, points, description, imageGUID, categorie) => {

        try {

            const params = {
                id,
                name,
                picture,
                price, 
                points, 
                description, 
                imageGUID,
                categorie
            };

            const result = await pool.query("update product set nom = :name, image = :picture, prix = :price, points = :points, description = :description, imageGUID = :imageGUID, categorie = :categorie where id = :id", params);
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

            const query = "update product set " + fields  + " where id = :id";
            
            const result = await pool.query(query, params);
            return result.affectedRows > 0;        

        } catch(err) {

            handleDBError(err);

        }  

    },
    
    
}

export default ProductModel;