CREATE TABLE IF NOT EXISTS users(
 id serial PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL,
 password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('Admin','Staff'))
);
CREATE TABLE IF NOT EXISTS suppliers(
 id serial PRIMARY KEY, name text UNIQUE NOT NULL, email text NOT NULL
);
CREATE TABLE IF NOT EXISTS products(
 id serial PRIMARY KEY, sku text UNIQUE NOT NULL, name text NOT NULL,
 supplier integer REFERENCES suppliers NOT NULL,
 price integer NOT NULL CHECK(price>0), stock integer NOT NULL CHECK(stock>=0),
 minimum integer NOT NULL CHECK(minimum>=0), active boolean DEFAULT true NOT NULL
);
CREATE TABLE IF NOT EXISTS orders(
 id serial PRIMARY KEY, product integer REFERENCES products NOT NULL,
 supplier integer REFERENCES suppliers NOT NULL,
 qty integer NOT NULL CHECK(qty>0), received timestamptz, created timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sales(
 id serial PRIMARY KEY, product integer REFERENCES products NOT NULL,
 qty integer NOT NULL CHECK(qty>0), price integer NOT NULL CHECK(price>0),
 actor integer REFERENCES users NOT NULL, created timestamptz DEFAULT now(),
 request_id uuid UNIQUE NOT NULL
);
CREATE TABLE IF NOT EXISTS activity(
 id serial PRIMARY KEY, actor integer REFERENCES users NOT NULL,
 detail text NOT NULL, created timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_pending ON orders(product) WHERE received IS NULL;
CREATE INDEX IF NOT EXISTS sales_date ON sales(created);

-- Upgrade a single-shop database once, in the same transaction as initialization.
CREATE TABLE IF NOT EXISTS workspaces(id serial PRIMARY KEY, name text NOT NULL);
DO $upgrade$
DECLARE
  t text;
  original integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema=current_schema() AND table_name='users' AND column_name='workspace_id') THEN
    IF EXISTS(SELECT 1 FROM users) THEN
      INSERT INTO workspaces(name) VALUES ('Original workspace') RETURNING id INTO original;
    END IF;
    FOREACH t IN ARRAY ARRAY['users','suppliers','products','orders','sales','activity'] LOOP
      EXECUTE format('ALTER TABLE %I ADD COLUMN workspace_id integer REFERENCES workspaces(id)',t);
      EXECUTE format('UPDATE %I SET workspace_id=$1',t) USING original;
      EXECUTE format('ALTER TABLE %I ALTER COLUMN workspace_id SET NOT NULL, ADD UNIQUE(workspace_id,id)',t);
    END LOOP;
    DROP INDEX IF EXISTS single_admin;
    CREATE UNIQUE INDEX workspace_admin ON users(workspace_id) WHERE role='Admin';
    ALTER TABLE users ADD COLUMN recovery_hash text, ADD COLUMN session_version integer NOT NULL DEFAULT 1;
    ALTER TABLE suppliers DROP CONSTRAINT suppliers_name_key, ADD UNIQUE(workspace_id,name);
    ALTER TABLE products DROP CONSTRAINT products_sku_key, ADD UNIQUE(workspace_id,sku),
      ADD FOREIGN KEY(workspace_id,supplier) REFERENCES suppliers(workspace_id,id);
    ALTER TABLE orders ADD FOREIGN KEY(workspace_id,product) REFERENCES products(workspace_id,id),
      ADD FOREIGN KEY(workspace_id,supplier) REFERENCES suppliers(workspace_id,id);
    ALTER TABLE sales DROP CONSTRAINT sales_request_id_key, ADD UNIQUE(workspace_id,request_id),
      ADD FOREIGN KEY(workspace_id,product) REFERENCES products(workspace_id,id),
      ADD FOREIGN KEY(workspace_id,actor) REFERENCES users(workspace_id,id);
    ALTER TABLE activity ADD FOREIGN KEY(workspace_id,actor) REFERENCES users(workspace_id,id);
  END IF;
END
$upgrade$;
