# Activer la connexion par nom d’utilisateur

La mise à jour ajoute un nom unique de 3 à 20 caractères (`a-z`, chiffres et `_`). Les adresses e-mail restent privées. Les nouveaux comptes et le compte déjà créé sont enregistrés dans une table protégée ; la fonction `username-auth` fait la correspondance côté serveur.

## 1. Mettre les fichiers de l’app sur GitHub

Remplace `index.html` par celui du ZIP et ajoute le dossier `supabase` fourni. Garde ton `config.js` actuel.

## 2. Ajouter la table des noms d’utilisateur

Dans Supabase, ouvre **SQL Editor → New query**. Copie-colle tout le fichier `supabase_username_auth.sql`, puis clique **Run** une seule fois. Cette migration ajoute aussi un nom au compte Clair existant.

## 3. Déployer la fonction

1. Dans Supabase, ouvre **Edge Functions → Deploy a new function → Via Editor**.
2. Nomme-la exactement `username-auth`.
3. Colle tout le contenu de `supabase/functions/username-auth/index.ts` et clique **Deploy function**.
4. Ouvre ensuite la fonction `username-auth`, va dans ses réglages et désactive **Verify JWT**. La fonction est appelée avant la connexion pour l’inscription et la connexion par nom. Elle vérifie elle-même la session pour modifier ou lire le nom d’un compte connecté.

Le fichier `supabase/config.toml` indique aussi ce réglage si tu déploies avec la CLI Supabase. Ne mets aucune clé secrète dans GitHub ou dans `config.js`.

## 4. Se connecter

Recharge Clair. À l’inscription, choisis un nom d’utilisateur unique. Ensuite, connecte-toi avec ce nom ou avec ton adresse e-mail. Pour modifier ton nom plus tard, ouvre **Mon compte → Nom d’utilisateur**.

Si Supabase indique que le nom est déjà pris, choisis-en un autre. Le nom n’est pas sensible aux majuscules : `Fidodu` et `fidodu` désignent le même nom.
