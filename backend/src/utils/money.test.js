const assert = require('node:assert/strict');
const {
  convertMinorUnits,
  fromMinorUnits,
  getCurrencyDecimals,
  toMinorUnits,
} = require('./money');

assert.equal(getCurrencyDecimals('USD'), 2);
assert.equal(getCurrencyDecimals('JPY'), 0);
assert.equal(getCurrencyDecimals('KWD'), 3);

assert.equal(toMinorUnits(19.99, 'USD'), 1999);
assert.equal(toMinorUnits('19.995', 'USD'), 2000);
assert.equal(toMinorUnits(1500, 'JPY'), 1500);
assert.equal(toMinorUnits(1.234, 'KWD'), 1234);

assert.equal(fromMinorUnits(1999, 'USD'), 19.99);
assert.equal(fromMinorUnits(1234, 'KWD'), 1.234);
assert.equal(fromMinorUnits(1500, 'JPY'), 1500);

assert.equal(convertMinorUnits(10000, 'USD', 'JPY', 154), 15400);
assert.equal(convertMinorUnits(1000, 'KWD', 'AED', 11.96), 1196);

console.log('All money.js minor-unit precision tests passed!');
