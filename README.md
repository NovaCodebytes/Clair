# Clair — comptes et synchronisation en ligne

Cette version utilise Supabase pour l'authentification et pour synchroniser les notes et les tâches entre appareils. GitHub Pages héberge les fichiers de l'app ; Supabase conserve les comptes et les données.

## Mise en route

1. Crée un projet sur [Supabase](https://supabase.com/).
2. Dans **SQL Editor**, exécute le contenu de `supabase.sql`.
3. Dans les réglages API du projet, copie l'URL du projet et sa clé **publishable** (ou la clé `anon` historique).
4. Remplace les valeurs de `config.js` par ces deux valeurs.
5. Publie `index.html` et `config.js` sur GitHub Pages. Garde `supabase.sql` et ce README dans le dépôt si tu veux.
6. Dans Supabase **Authentication → URL Configuration**, ajoute l'adresse GitHub Pages dans les URL autorisées. Exemple : `https://TON-NOM.github.io/TON-DEPOT/`.

Les personnes peuvent ensuite créer leur propre compte depuis l'écran d'inscription. Chaque compte ne peut lire et modifier que son propre espace grâce aux règles RLS de la table.

La clé publishable/anon peut être présente dans une app web. **Ne mets jamais la clé `service_role` dans `config.js` ou dans le dépôt.**

Par défaut, Supabase peut demander de confirmer l'adresse e-mail. Dans ce cas, l'utilisateur confirme le lien reçu avant de se connecter.
