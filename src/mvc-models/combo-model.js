import pool from '#services/db.js';
import { handleDBError } from '#tools';

const ComboModel = {

    // filterData = { categorie: 'xxx' } ou {}
    // sortData = { nom: 'asc' } ou {}
    selectAll: async (filterData, sortData) => {

        try {

            const params = {};
            let where = '';
            let orderBy = '';

            // filtre par categorie (valeur en parametre, pas dans la requete)
            if (Object.hasOwn(filterData, 'categorie')) {
                where = ' WHERE categorie = :categorie';
                params.categorie = filterData.categorie;
            }

            // tri : les colonnes sont deja validees dans le controller
            const sort = [];

            for (const [key, value] of Object.entries(sortData)) {
                sort.push(key + ' ' + value.toUpperCase());
            }

            if (sort.length > 0) {
                orderBy = ' ORDER BY ' + sort.join(', ');
            }

            const query = `SELECT id, nom, image, imageGUID, prix, points, listeDesProduits, categorie FROM combo` + where + orderBy;

            const rows = await pool.query(query, params);

            return rows; // MariaDB retourne un tableau de résultats

        } catch(err) {

            handleDBError(err);

        }
    },

    selectById: async (id) => {

        try {

            const params = {
                id
            };

            // const [row] = va extraire la première ligne avec les données
            const [row] = await pool.query("SELECT id, nom, image, imageGUID, prix, points, listeDesProduits, categorie FROM combo WHERE id = :id", params);
            return row;

        } catch(err) {

            handleDBError(err);

        }
    },

    insertOne: async (nom, image, imageGUID, prix, points, listeDesProduits, categorie) => {

        try {

            const params = {
                nom,
                image,
                imageGUID,
                prix,
                points,
                listeDesProduits,
                categorie
            };

            const result = await pool.query("INSERT INTO combo (nom, image, imageGUID, prix, points, listeDesProduits, categorie) VALUES (:nom, :image, :imageGUID, :prix, :points, :listeDesProduits, :categorie)", params);
            return Number(result.insertId);

        } catch(err) {

            handleDBError(err);

        }

    },

    deleteById: async (id) => {

        try {

            const params = {
                id
            };

            const result = await pool.query("DELETE FROM combo WHERE id = :id", params);
            return result.affectedRows > 0;

        } catch(err) {

            handleDBError(err);

        }
    },

    updateById: async (id, nom, image, imageGUID, prix, points, listeDesProduits, categorie) => {

        try {

            const params = {
                id,
                nom,
                image,
                imageGUID,
                prix,
                points,
                listeDesProduits,
                categorie
            };

            const result = await pool.query("UPDATE combo SET nom = :nom, image = :image, imageGUID = :imageGUID, prix = :prix, points = :points, listeDesProduits = :listeDesProduits, categorie = :categorie WHERE id = :id", params);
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

            // requete dynamique : data contient juste des colonnes controlees par le controller
            const fields = Object.entries(data)
            .map(([key]) => `${key} = :${key}`)
            .join(', ');

            const query = "UPDATE combo SET " + fields + " WHERE id = :id";

            const result = await pool.query(query, params);
            return result.affectedRows > 0;

        } catch(err) {

            handleDBError(err);

        }

    },

}

export default ComboModel;
