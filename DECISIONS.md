# Decisions

Why this project is built the way it is, in the owner's own words. Each
`<!-- OWNER: ... -->` block is for you to replace with your answer.


## Money type

Chosen: `amount` is `NUMERIC(18, 2)`

DOUBLE PRECISION was changed to NUMERIC(18, 2). 
Otherwise, we could get a result like 5723.679999999999


## Primary keys and seed data

Chosen: `SERIAL` ids, sequence is computed using MAX(id) 
The sequence is computed using MAX(id), since the existing seeded values and the values produced by the increment would otherwise lead to a conflict (duplicate ids)


## Balance and available

Chosen: `balance` from COMPLETED rows, `available` minus open holds

Balance consists only of COMPLETED transactions. Available is the balance minus open outgoing holds. Alice as an example:

Additions: 2500.10 + 0.10 + 0.20 + 2500.10 + 50.00 + 0.30 + 49.99 + 75.25 + 100.00 + 2500.10 + 500.00 = 8276.14
Deductions: 45.67 + 1000.00 + 199.99 + 20.00 + 12.34 + 33.33 + 33.33 + 33.33 + 1100.00 + 64.50 + 9.97 = 2552.46
Balance: 8276.14 − 2552.46 = 5723.68
The balance does not take holds and failed transactions into account: 
#4 HELD 45.67
#17 FAILED 150.00
#22 HELD 300.00
#23 HELD 80.00
#25 HELD 25.00
#26 FAILED 25.00
#27 HELD 1000.00
#32 HELD 200.00

Available is the balance minus open outgoing holds:
Balance 5723.68
#4 closed by #5 = 0
#22: no children, 300.00 is being held (5723.68 - 300 = 5423.68)
#23: capture #24 deducted 64.50, remaining hold balance 80.00 − 64.50 = 15.50 (5423.68 - 15.50 = 5408.18)
#25: #26 FAILED released the hold = 0
Available: 5408.18

## Monthly stats

Chosen: UTC months, COMPLETED only, same account transfers excluded

Month in UTC, only COMPLETED, a transfer between accounts of the same user does not count, a refund reduces the expense, currencies are not added together

## Mutations and concurrency

Chosen: deposit/withdraw/transfer run in a DB transaction with `SELECT ... FOR UPDATE` on accounts

Two concurrent withdrawals (or transfers) cannot overdraw an account, because of using a DB transaction with SELECT ... FOR UPDATE on the accounts, which locks the rows and serializes the balance check and the debit

## Nested data in GraphQL

Chosen: one Prisma `findFirst` with accounts and transactions

Query.user resolver does not hit the database separately for each nested field. The resolver calls getUser(name) once. After that, it makes a single Prisma findFirst call with include: the user's accounts, incoming and outgoing transactions, and, for outgoing transactions, their child rows by parent_id. For the query in the README, two SQL queries are made:
1. users where name = 'Alice'
2. accounts where user_id = 1, ordered by id ascending
Then the transaction queries follow

## Database initialization

Chosen: each app container runs `prisma migrate deploy` on start

Migrations live in prisma/migrations and are applied by running npx prisma migrate deploy inside the application container, right at startup. Nest must not start until the migrations have passed. If a migration fails, the container does not start either.

When two replicas start simultaneously, both call migrate deploy. Prisma takes an advisory lock in Postgres, so only one process changes the schema. For example, app-1 applied all three migrations, while app-2 waited and then wrote "No pending migrations to apply".

## Dockerfile

Chosen: `node:alpine` image, `npm ci && npm run build`, start with migrate + `node dist/main`

The image contains Node, the source code, prisma/migrations, node_modules together with the Prisma CLI and TypeScript, the generated client, and the built dist. This is so the container can install the dependencies itself, build the application, apply the migrations, and run node dist/main.

The app image size is 1.19 GB.

Nest starts 3.5s after the container is started (not counting the build).

## Template conventions

Chosen: didn't use Claude's skills because found them unreasonable


## What I delegated

Chosen: I used AI tools to look up the information I needed and to write parts of the code.
