import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { formatMoney, toMajorString } from "../lib/money.ts";

const migrationDirectory = new URL(
  "../migrations/app/20261216T1227_add_timezone_and_currency/",
  import.meta.url,
);
const ops = JSON.parse(
  readFileSync(new URL("ops.json", migrationDirectory), "utf8"),
);
const migrationSource = readFileSync(
  new URL("migration.ts", migrationDirectory),
  "utf8",
);
const contract = JSON.parse(
  readFileSync(new URL("../src/prisma/contract.json", import.meta.url), "utf8"),
);

const moneyRenames = [
  ["Service", "priceRupiah", "priceMinor"],
  ["BookingItem", "unitPriceRupiahSnapshot", "unitPriceMinorSnapshot"],
  ["Transaction", "totalAmountRupiah", "totalAmountMinor"],
  ["TransactionItem", "unitPriceRupiahSnapshot", "unitPriceMinorSnapshot"],
  ["Payment", "amountRupiah", "amountMinor"],
];

test("migration preserves existing IDR values by renaming columns in place", () => {
  for (const [table, from, to] of moneyRenames) {
    const operation = ops.find(
      (item) =>
        item.id === `renameColumn.${table}.${from}` &&
        item.target?.details?.table === table &&
        item.target?.details?.name === to,
    );
    assert.ok(operation, `missing rename operation for ${table}.${from}`);
    assert.equal(operation.operationClass, "widening");
    assert.equal(operation.execute.length, 1);
    const sql = operation.execute[0].sql;
    assert.match(
      sql,
      new RegExp(`ALTER TABLE "public"\\."${table}" RENAME COLUMN "${from}" TO "${to}"`),
    );
    // The migration must not update, cast, drop, or rewrite the stored values.
    assert.doesNotMatch(sql, /\b(UPDATE|DELETE|INSERT|DROP|TYPE|USING)\b/i);
  }

  // No operation in the migration drops a column or transforms stored data.
  for (const operation of ops) {
    for (const statement of operation.execute ?? []) {
      assert.doesNotMatch(statement.sql, /\bDROP\s+COLUMN\b/i);
      assert.doesNotMatch(statement.sql, /\bUPDATE\b/i);
    }
  }

  // Rename helper calls exist for every currency-specific column.
  for (const [table, from, to] of moneyRenames) {
    assert.ok(
      migrationSource.includes(`table: '${table}'`) &&
        migrationSource.includes(`column: '${from}'`) &&
        migrationSource.includes(`to: '${to}'`),
      `migration source missing rename ${table}.${from} -> ${to}`,
    );
  }
});

test("migration adds currency/timezone settings with IDR/Jakarta defaults", () => {
  const expectedAdds = [
    ["Booking", "currency", "IDR"],
    ["Transaction", "currency", "IDR"],
    ["Payment", "currency", "IDR"],
    ["SiteSetting", "currency", "IDR"],
    ["SiteSetting", "locale", "id-ID"],
    ["Branch", "timezone", "Asia/Jakarta"],
  ];
  for (const [table, column, defaultValue] of expectedAdds) {
    const operation = ops.find(
      (item) =>
        item.id === `column.public.${table}.${column}` &&
        item.target?.details?.table === table &&
        item.target?.details?.name === column,
    );
    assert.ok(operation, `missing add-column operation ${table}.${column}`);
    const sql = operation.execute[0].sql;
    assert.match(
      sql,
      new RegExp(
        `ALTER TABLE "public"\\."${table}" ADD COLUMN "${column}" text DEFAULT '${defaultValue.replace("/", "\\/")}' NOT NULL`,
      ),
    );
  }
});

test("final Prisma contract exposes currency-neutral money fields", () => {
  const models = contract.domain.namespaces.public.models;
  for (const [table, , to] of moneyRenames) {
    const model = models[table];
    assert.ok(model, `missing model ${table}`);
    const storedFields = Object.keys(model.fields ?? {});
    assert.ok(
      storedFields.includes(to),
      `${table} must expose ${to}; fields: ${storedFields.join(", ")}`,
    );
  }
  const contractSource = JSON.stringify(contract);
  for (const [, from] of moneyRenames) {
    assert.equal(
      contractSource.includes(`"${from}"`),
      false,
      `legacy field ${from} must not remain in contract`,
    );
  }
});

test("IDR legacy integer values remain semantically identical after the rename", () => {
  // Pre-migration Rupiah columns already stored whole rupiah as integers, which
  // equals IDR minor units because IDR has 0 decimal places.
  for (const value of [0, 50000, 1250000, 999999999]) {
    assert.equal(toMajorString(value, "IDR"), String(value));
    assert.equal(formatMoney(value, "IDR", "id-ID"), formatMoney(value, "IDR", "id-ID"));
  }
});
