# Haute-Couleur

Galerie en ligne des aquarelles de David Marchand, publiée avec GitHub Pages. Les caractéristiques sont stockées dans Supabase ; le catalogue initial conserve ses images dans le dépôt, et les nouvelles images envoyées depuis l’espace administrateur sont stockées dans Supabase Storage.

## Configuration

1. Créez un projet Supabase. Dans **SQL Editor**, exécutez [`supabase/setup.sql`](supabase/setup.sql), puis [`supabase/seed.sql`](supabase/seed.sql) pour importer les 97 œuvres actuellement publiées. Les images initiales restent hébergées dans le dépôt ; les nouvelles images peuvent être envoyées dans Supabase Storage depuis l’espace administrateur.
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
6. Dans **Authentication → URL Configuration → Redirect URLs**, autorisez `https://davidmarchand2b-max.github.io/haute-couleur/` pour les liens de réinitialisation du mot de passe.
7. Une fois le déploiement terminé, ouvrez le site et utilisez **Ajouter / Gérer** pour vous connecter, modifier les images et gérer les caractéristiques (format, support, prix, disponibilité, description et symbolique). En cas d’oubli, saisissez votre e-mail et choisissez **Mot de passe oublié ?** ; le lien reçu permet de définir un nouveau mot de passe.
8. Pour activer le tableau des consultations, exécutez une fois [`supabase/analytics.sql`](supabase/analytics.sql) dans le SQL Editor. Il comptabilise les ouvertures des fiches d’œuvres et le tableau (visible dans l’espace administrateur) est classé par nombre de consultations. Seuls des totaux sont conservés, sans identifiant visiteur.

Les images importées sont limitées à 10 Mo et aux formats JPEG, PNG, WebP et AVIF. Le dépôt ne contient volontairement aucune clé de service ni mot de passe Supabase.

Sans configuration Supabase, le site continue d’afficher le catalogue statique, mais l’espace de gestion reste indisponible. Une fois la base créée, le catalogue peut être importé depuis `supabase/seed.sql`.

## Sécurité

Les visiteurs peuvent lire les œuvres et images publiques. Seuls les comptes inscrits dans `public.app_admins` peuvent modifier le catalogue ou envoyer des images ; ces règles sont appliquées par Row Level Security et les politiques Supabase Storage. Le site ne propose pas de création de compte administrateur. Les clés **anon/publishable** sont destinées au navigateur ; **ne publiez jamais une clé `service_role`**.

Le script `supabase/seed.sql` peut être relancé sans écraser les modifications existantes : les lignes déjà présentes sont ignorées.

Dans la galerie, le bouton **Découvrir le prix** sous chaque aquarelle affiche son prix ou son statut sans quitter la page. Ces valeurs restent aussi présentes sur les fiches détaillées et les cartels QR.
