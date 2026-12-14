// chemin de base des routes v2 (pour construire les liens)
const COMBO_V2_PATH = '/v2/combos';

const ComboView = {

    single: (combo) => {

        return {

            id: combo.id,
            nom: combo.nom,
            image: combo.image,           // nom original du fichier
            imageGUID: combo.imageGUID,   // nom du fichier dans public
            prix: combo.prix,
            points: combo.points,
            listeDesProduits: combo.listeDesProduits,
            categorie: combo.categorie
        };

    },

    collection: (combos) => {

       // Map va créer un tableau avec tous les résultats
       return combos.map(ComboView.single);

    },

    

    // show v2 
    singleV2: (combo) => {

        return {
            ...ComboView.single(combo),
            _links: {
                self: { href: COMBO_V2_PATH + '/' + combo.id },
                collection: { href: COMBO_V2_PATH }
            }
        };

    },

    // index v2 
    collectionV2: (combos) => {

        return combos.map((combo) => {
            return {
                ...ComboView.single(combo),
                _links: {
                    self: { href: COMBO_V2_PATH + '/' + combo.id }
                }
            };
        });

    }

};

export default ComboView;
