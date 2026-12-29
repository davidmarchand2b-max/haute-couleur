# Haute-Couleur

Galerie en ligne des aquarelles de David Marchand. Le site statique est publié avec GitHub Pages ; les œuvres et les images sont stockées dans Supabase.

## Configuration

1. Créez un projet Supabase. Dans **SQL Editor**, exécutez [`supabase/setup.sql`](supabase/setup.sql).
2. Dans **Authentication → Users**, créez un utilisateur avec votre adresse e-mail et un mot de passe. La création publique de comptes est désactivée.
3. Dans **SQL Editor**, autorisez cet utilisateur comme administrateur en remplaçant l’UUID ci-dessous par celui affiché dans la liste des utilisateurs :

   ```sql
   insert into public.app_admins (user_id)
   values ('UUID-DE-L-UTILISATEUR');
   ```

4. Copiez l’URL du projet et sa clé cliente **anon** (ou **publishable**) depuis les réglages API de Supabase dans `config.js` :

   ```js
   export const SUPABASE_URL = "https://votre-projet.supabase.co";
   export const SUPABASE_ANON_KEY = "votre-cle-publique";
   ```

   Ces deux valeurs sont destinées au navigateur. **N’ajoutez jamais une clé `service_role`** au site ou au dépôt.

5. Activez GitHub Pages pour le dépôt en choisissant **GitHub Actions** comme source dans **Settings → Pages**. Le workflow `.github/workflows/pages.yml` publie le site à chaque push sur `main`.
6. Une fois le déploiement terminé, ouvrez le site et utilisez **Ajouter / Gérer** pour vous connecter et renseigner vos œuvres. L’espace administrateur inclut une médiathèque où importer, rechercher et réutiliser les images dans plusieurs fiches d’œuvres.

Les images importées sont limitées à 10 Mo et aux formats JPEG, PNG, WebP et AVIF. Le script SQL associe aussi à la médiathèque les images déjà enregistrées dans les fiches. Le dépôt ne contient volontairement aucune clé de service ni mot de passe Supabase.

## Sécurité

Les visiteurs peuvent lire les œuvres et images publiques. Seuls les comptes inscrits dans `public.app_admins` peuvent modifier le catalogue, consulter la médiathèque ou envoyer des images ; ces règles sont appliquées par Row Level Security et les politiques Supabase Storage. Une image référencée par une œuvre ne peut pas être supprimée de la médiathèque. Le site ne propose pas de création de compte administrateur. Les clés **anon/publishable** sont destinées au navigateur ; **ne publiez jamais une clé `service_role`**.
