CREATE TABLE IF NOT EXISTS users(
 id serial PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL,
 password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('Admin','Staff'))
);
CREATE UNIQUE INDEX IF NOT EXISTS single_admin ON users(role) WHERE role='Admin';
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
