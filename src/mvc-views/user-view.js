const UserView = {

    // Ne jamais renvoyer pass_hash ni hash (clé API)
    single: (user) => {

        return {
            id: user.id,
            email: user.email,
            role: user.role,
            revoked: user.revoked,
            company_name: user.company_name,
            logo : user.logo

        };

    }, 

    collection: (users) => {

       return users.map(UserView.single);

    }

};

export default UserView;
