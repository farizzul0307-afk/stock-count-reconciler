// Run with: node test.js
const assert = require("assert");
const R = require("./recon.js");
let n = 0;
const test = (name, fn) => { fn(); n++; console.log("ok -", name); };

const DATA = `material,description,unit,system,counted,price
MAT-1,"Bolt, hex M8",PC,1000,995,0.20
MAT-2,Pump,EA,4,3,640
MAT-3,Tape,ROL,200,200,1.20
MAT-4,Gloves,BOX,50,40,9.50
MAT-5,Label,ROL,0,6,3.30`;

test("parsing handles a header, quoted commas and bad rows", () => {
  const p = R.parseItems(DATA + "\nMAT-6,Oil,L,ten,5,1\nMAT-7,Short,EA,1");
  assert.strictEqual(p.items.length, 5);
  assert.strictEqual(p.items[0].description, "Bolt, hex M8");
  assert.strictEqual(p.errors.length, 2);
  assert.match(p.errors[0], /MAT-6/);
});

test("tabs work as separators (pasted from a spreadsheet)", () => {
  const p = R.parseItems("MAT-1\tBolt\tPC\t10\t9\t1");
  assert.deepStrictEqual(p.items[0], { material: "MAT-1", description: "Bolt", unit: "PC", system: 10, counted: 9, price: 1 });
});

test("differences, values and the two tolerances", () => {
  const r = R.reconcile(R.parseItems(DATA).items, { pct: 0.02, value: 100 });
  const by = Object.fromEntries(r.rows.map(x => [x.material, x]));
  assert.strictEqual(by["MAT-1"].diff, -5);
  assert.strictEqual(by["MAT-1"].value, -1);
  assert.strictEqual(by["MAT-1"].status, "within tolerance", "0.5% and RM 1");
  assert.strictEqual(by["MAT-2"].status, "recount", "only 1 unit but RM 640");
  assert.deepStrictEqual(by["MAT-2"].reasons, ["over 2%", "over 100 in value"]);
  assert.strictEqual(by["MAT-3"].status, "match");
  assert.deepStrictEqual(by["MAT-4"].reasons, ["over 2%"], "20% but only RM 95");
  assert.deepStrictEqual(by["MAT-5"].reasons, ["counted but none in system"]);
});

test("totals and accuracy", () => {
  const r = R.reconcile(R.parseItems(DATA).items, { pct: 0.02, value: 100 });
  assert.strictEqual(r.systemValue, 200 + 2560 + 240 + 475);
  assert.strictEqual(r.net, -1 - 640 - 95 + 19.8);
  assert.strictEqual(r.gross, 1 + 640 + 95 + 19.8);
  assert.strictEqual(r.countAccuracy, 1 / 5);
  assert.ok(Math.abs(r.valueAccuracy - (1 - 755.8 / 3475)) < 1e-12);
  assert.strictEqual(r.recount, 3);
  assert.deepStrictEqual(r.rows.map(x => x.material), ["MAT-2", "MAT-4", "MAT-5", "MAT-1", "MAT-3"], "largest value first");
});

test("recount list contains only flagged items and quotes commas", () => {
  const csv = R.recountCSV(R.reconcile(R.parseItems(DATA).items));
  const lines = csv.trim().split("\r\n");
  assert.strictEqual(lines.length, 4);
  assert.ok(lines[1].startsWith("MAT-2,Pump,EA,4,3,-1,-640.00"));
  assert.ok(!csv.includes("MAT-1"));
});

test("floating point does not create false differences", () => {
  const r = R.reconcile([{ material: "X", description: "", unit: "KG", system: 0.3, counted: 0.1 + 0.2, price: 10 }]);
  assert.strictEqual(r.rows[0].status, "match");
});

console.log(`\n${n} tests passed`);
