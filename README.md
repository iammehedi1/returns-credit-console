# Relay Returns

A small retail desk for return authorization, condition checks and recorded credits. Each return reserves original order units and keeps the original per-unit charge. All orders and credit records are synthetic.

[Open the demo](https://iammehedi1.github.io/returns-credit-console/) · [CI runs](https://github.com/iammehedi1/returns-credit-console/actions)

Authorize two Linen aprons for the Wrong size reason. The order began with four aprons and one prior return. Inspect the new authorization as Restock, issue the $53.00 credit, and download the CSV. The demo date is fixed to make the 30-day eligibility window reproducible.

Run `npm test` with Node.js and `npm start` with Python 3. Open `http://localhost:8000`. Records persist in this browser. The project demonstrates the credit lifecycle using fictional data.
