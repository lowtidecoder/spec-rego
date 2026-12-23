// L081-semver. SemVer 2.0.0 precedence with OPA's signed 64-bit core components.
import { num } from '../core/number.js';
import { builtinError, operandOf } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { quote } from '../core/text.js';

const COMPARE = 'semver.compare';
const MAX_CORE = '9223372036854775807';
const DECIMAL = /^[0-9]+$/;
const IDENTIFIER = /^[0-9A-Za-z-]+$/;
const ORDER = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const integerOrder = (a, b) => ORDER(a.length, b.length) || ORDER(a, b);
const leadingZero = (text) => text.length > 1 && text[0] === '0';

function parseVersion(text) {
  if (typeof text !== 'string') return null;
  const unprefixed = text.startsWith('v') ? text.slice(1) : text;
  if (/[^0-9A-Za-z.+-]/.test(unprefixed)) return null;
  const [version, build, extra] = unprefixed.split('+');
  if (extra !== undefined || (build !== undefined && !build.split('.').every((part) => IDENTIFIER.test(part)))) {
    return null;
  }
  const dash = version.indexOf('-');
  const core = (dash === -1 ? version : version.slice(0, dash)).split('.');
  if (core.length !== 3 || !core.every(isCoreNumber)) return null;
  const pre = dash === -1 ? [] : version.slice(dash + 1).split('.');
  if (!pre.every((part) => IDENTIFIER.test(part) && !(DECIMAL.test(part) && leadingZero(part)))) return null;
  return { core, pre };
}

function isCoreNumber(part) {
  return DECIMAL.test(part) && !leadingZero(part) && integerOrder(part, MAX_CORE) <= 0;
}

function compareIdentifier(a, b) {
  const aNumber = DECIMAL.test(a);
  const bNumber = DECIMAL.test(b);
  if (aNumber !== bNumber) return aNumber ? -1 : 1;
  return aNumber ? integerOrder(a, b) : ORDER(a, b);
}

function comparePre(a, b) {
  if (a.length === 0 || b.length === 0) return ORDER(b.length, a.length);
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const order = compareIdentifier(a[i], b[i]);
    if (order !== 0) return order;
  }
  return ORDER(a.length, b.length);
}

function requireVersion(text, position) {
  const parsed = parseVersion(text);
  if (parsed === null) {
    throw builtinError(COMPARE, `operand ${position}: string ${quote(text)} is not a valid SemVer`);
  }
  return parsed;
}

function compare([first, second]) {
  const aText = operandOf(COMPARE, 1, first, 'string');
  const bText = operandOf(COMPARE, 2, second, 'string');
  const a = requireVersion(aText, 1);
  const b = requireVersion(bText, 2);
  for (let i = 0; i < a.core.length; i++) {
    const order = integerOrder(a.core[i], b.core[i]);
    if (order !== 0) return num(order);
  }
  return num(comparePre(a.pre, b.pre));
}

defineBuiltin('semver.is_valid', { fn: ([value]) => parseVersion(value) !== null });
defineBuiltin(COMPARE, { fn: compare });
