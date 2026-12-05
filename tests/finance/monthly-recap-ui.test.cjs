const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const { cash, record } = require('./fixtures.cjs');
const { monthlyRecap } = require('../../.expo/finance-tests/reporting/monthly-recap.js');
function harness(file, { hidden = false, preview = false, transactions: initialTransactions } = {}) {
  const hooks = [], navigation = [], notices = [], exports = [], captureOptions = [];
  let cursor = 0, captures = 0, closed = 0;
  const finance = { accounts: [cash], transactions: initialTransactions ?? [record({ amount: 9876, notes: 'PRIVATE NOTE', transactionDate: '2026-11-09' })], goals: [], debts: [], debtPayments: [], currentDate: '2026-12-01', showNotice: text => notices.push(text) };
  const recap = monthlyRecap(finance.accounts, finance.transactions, [], [], [], '2026-11', finance.currentDate);
  const jsx = (type, props) => ({ type, props });
  const sandbox = { exports: {}, setTimeout, clearTimeout, require(name) {
    if (name === 'react') return {
      useState: initial => { const i = cursor++; if (!(i in hooks)) hooks[i] = typeof initial === 'function' ? initial() : initial; return [hooks[i], value => hooks[i] = typeof value === 'function' ? value(hooks[i]) : value]; },
      useRef: initial => { const i = cursor++; return hooks[i] ?? (hooks[i] = { current: initial }); }, useMemo: fn => fn(),
    };
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
    if (name === 'react-native') return { Image: 'NativeImage', View: 'View', Modal: 'Modal', ScrollView: 'Scroll', Switch: 'Switch', Pressable: 'Pressable', Platform: { OS: 'android' }, useWindowDimensions: () => ({ width: 360 }) };
    if (name === 'expo-linear-gradient') return { LinearGradient: 'Gradient' };
    if (name === 'react-native-safe-area-context') return { SafeAreaView: 'Safe' };
    if (name === 'react-native-svg') return { __esModule: true, default: 'Svg', Image: 'SvgImage', Text: 'SvgText', Rect: 'Rect', Line: 'Line', Circle: 'Circle', G: 'G', Defs: 'Defs', LinearGradient: 'SvgGradient', Stop: 'Stop' };
    if (name === 'expo-router') return { router: { push: value => navigation.push(value) } };
    if (name === '@react-native-vector-icons/ionicons') return { Ionicons: 'Icon' };
    if (name === '@/components/themed-text') return { ThemedText: 'Text' };
    if (name === '@/hooks/use-theme') return { useTheme: () => ({ text: 'black', border: 'gray' }) };
    if (name === '@/hooks/amount-visibility') return { useAmountVisibility: () => ({ hidden, conceal: text => hidden ? text.replace(/(?:\u20b1|PHP\s*)\d+(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?%/g, 'hidden') : text, formatAmount: hidden ? () => 'hidden' : require('../../.expo/finance-tests/domain/money.js').formatMoney }) };
    if (name.endsWith('/provider')) return { useFinance: () => finance };
    if (name.endsWith('/ui')) return { FinanceScreen: 'Screen', ActionButton: 'Action' };
    if (name.endsWith('/home-month-picker')) return { HomeMonthPicker: 'Month' };
    if (name.endsWith('/amount-visibility-button')) return { AmountVisibilityButton: 'Visibility' };
    if (name.endsWith('/kuwe-image')) return { KuweImage: 'Kuwe' };
    if (name.endsWith('/category-visual')) return { CategoryIcon: 'Category' };
    if (name.endsWith('/monthly-recap-share')) return { MonthlyRecapShare: 'Preview' };
    if (name.endsWith('/recap-image')) return { saveRecapImage: async (...args) => { exports.push(args); return true; }, shareRecapImage: async (...args) => exports.push(args) };
    if (name.endsWith('.png')) return 123;
    if (name.includes('/reporting/')) return require('../../.expo/finance-tests/reporting/' + name.split('/').at(-1) + '.js');
    throw new Error(name);
  } };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/' + file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, sandbox);
  function render() {
    cursor = 0; const nodes = [];
    function walk(node) {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node?.props) return;
      if (typeof node.type === 'function') return walk(node.type(node.props));
      nodes.push(node);
      if (node.type === 'Svg') node.props.ref.current = { toDataURL: (callback, options) => { captures++; captureOptions.push(options); callback('SAFE-PNG'); } };
      walk(node.props.children);
    }
    const component = sandbox.exports.default ?? sandbox.exports.MonthlyRecapShare;
    walk(component(preview ? { recap, onClose: () => closed++, onNotice: text => notices.push(text) } : {}));
    return nodes;
  }
  return { render, finance, navigation, notices, exports, captureOptions, captures: () => captures, closed: () => closed };
}
test('recap opens the last completed month, rejects future selection and does not export before preview', () => {
  const h = harness('screens/monthly-recap-screen.tsx'); let nodes = h.render();
  assert.equal(nodes.find(node => node.type === 'Month').props.value, '2026-11');
  assert.equal(h.exports.length, 0); assert.ok(!nodes.some(node => node.type === 'Preview'));
  nodes.find(node => node.type === 'Month').props.onChange('2027-01'); nodes = h.render();
  assert.equal(nodes.find(node => node.type === 'Month').props.value, '2026-11'); assert.match(h.notices[0], /earlier month/);
  nodes.find(node => node.type === 'Month').props.onChange('2026-12'); nodes=h.render();
  assert.equal(nodes.find(node => node.type === 'Month').props.value,'2026-11');
  assert.match(h.notices.at(-1),/ready next month/);
  nodes.find(node => node.props.label === 'Share recap').props.onPress(); nodes = h.render();
  assert.ok(nodes.some(node => node.type === 'Preview')); assert.equal(h.exports.length, 0);
});
test('private recap respects hidden amounts and never renders notes or individual transactions', () => {
  const h = harness('screens/monthly-recap-screen.tsx', { hidden: true });
  const nodes = h.render();
  const texts = nodes.filter(node => node.type === 'Text').map(node => node.props.children).join(' ');
  assert.ok(texts.includes('hidden')); assert.ok(!texts.includes('98.76')); assert.ok(!texts.includes('PRIVATE NOTE'));
});
test('preview shows amounts by default, can hide them and exports only after an explicit action', async () => {
  const h = harness('components/recap/monthly-recap-share.tsx', { preview: true }); let nodes = h.render();
  assert.equal(nodes.find(node => node.props.label === 'Save image').props.disabled, true);
  assert.equal(nodes.find(node => node.props.accessibilityLabel === 'Hide amounts in the image').props.accessibilityState.selected, true);
  assert.ok(JSON.stringify(nodes.filter(node => node.type === 'SvgText')).includes('98.76'));
  assert.equal(h.captures(), 0);
  nodes.find(node => node.type === 'Svg').props.onLayout({ nativeEvent: { layout: { width: 296, height: 370 } } });
  nodes = h.render();
  assert.equal(nodes.find(node => node.props.label === 'Save image').props.disabled, true);
  // Cached SVG images never emit onLoad on Android; native Image must unblock exporting.
  nodes.find(node => node.type === 'NativeImage').props.onLoad(); nodes = h.render();
  assert.equal(nodes.find(node => node.props.label === 'Save image').props.disabled, false);
  nodes.find(node => node.props.accessibilityLabel === 'Hide amounts in the image').props.onPress(); nodes = h.render();
  assert.ok(!JSON.stringify(nodes.filter(node => node.type === 'SvgText')).includes('98.76'));
  nodes.find(node => node.props.accessibilityLabel === 'Show amounts in the image').props.onPress(); nodes = h.render();
  nodes.find(node => node.props.label === 'Save image').props.onPress();
  nodes.find(node => node.props.label === 'Save image').props.onPress();
  await new Promise(setImmediate);
  assert.equal(h.captures(), 1); assert.equal(h.exports.length, 1); assert.equal(h.exports[0][0], 'SAFE-PNG');
  nodes = h.render(); assert.ok(nodes.some(node => node.props.children === 'Recap image saved to your selected folder.'));
  nodes.find(node => node.props.label === 'Cancel').props.onPress(); assert.equal(h.closed(), 1);
});


test('post and story previews use the chosen export size and counts need explicit opt-in', async () => {
  const h = harness('components/recap/monthly-recap-share.tsx', { preview: true }); let nodes = h.render();
  const svg = nodes.find(node => node.type === 'Svg');
  assert.equal(svg.props.height / svg.props.width, 1350 / 1080);
  assert.equal(nodes.find(node => node.props.accessibilityLabel === 'Number of entries').props.value, false);
  nodes.find(node => node.props.label === 'Story (9:16)').props.onPress();
  nodes.find(node => node.props.accessibilityLabel === 'Number of entries').props.onValueChange(true);
  nodes.find(node => node.type === 'SvgImage').props.onLoad();
  nodes = h.render();
  assert.equal(nodes.find(node => node.props.label === 'Save image').props.disabled, true);
  nodes.find(node => node.type === 'Svg').props.onLayout({ nativeEvent: { layout: { width: 296, height: 526 } } });
  nodes = h.render();
  const story = nodes.find(node => node.type === 'Svg');
  assert.ok(Math.abs(story.props.height / story.props.width - 1920 / 1080) < 1e-10);
  assert.ok(nodes.some(node => node.type === 'SvgText' && /1 expense/.test(node.props.children)));
  assert.ok(JSON.stringify(nodes.filter(node => node.type === 'SvgText')).includes('98.76'));
  nodes.find(node => node.props.label === 'Save image').props.onPress(); await new Promise(setImmediate);
  assert.equal(h.captureOptions[0].width, 1080); assert.equal(h.captureOptions[0].height, 1920);
  nodes = h.render();
  nodes.find(node => node.props.label === 'Post (4:5)').props.onPress(); nodes = h.render();
  nodes.find(node => node.props.label === 'Save image').props.onPress(); await new Promise(setImmediate);
  assert.equal(h.captureOptions[1].width, 1080); assert.equal(h.captureOptions[1].height, 1350);
});

test('recap highlights counts and hides spending percentages along with amounts', () => {
  const h = harness('screens/monthly-recap-screen.tsx', { hidden: true });
  const nodes = h.render();
  const texts = nodes.filter(node => node.type === 'Text').map(node => Array.isArray(node.props.children) ? node.props.children.join('') : node.props.children).join(' ');
  assert.match(texts, /1 expense recorded/);
  nodes.find(node => node.props.accessibilityLabel === 'Top categories').props.onPress();
  const breakdown = h.render();
  assert.ok(breakdown.some(node => node.props.children === 'Top spending categories'));
  assert.ok(!JSON.stringify(breakdown.filter(node => node.type === 'Text')).includes('100%'));
  assert.ok(!texts.includes('100%')); assert.ok(!texts.includes('98.76'));
  assert.equal(nodes.find(node => node.type === 'Kuwe').props.expression, 'covering-eyes');
});


test('recap tabs separate totals, breakdowns and explanations while keeping month and sharing available', () => {
  const h = harness('screens/monthly-recap-screen.tsx', { transactions: [
    record({ type: 'INCOME', category: 'Salary', amount: 50000, transactionDate: '2026-11-09' }),
    record({ id: 'meals', category: 'Meals', amount: 12000, transactionDate: '2026-11-09' }),
  ] });
  let nodes = h.render();
  assert.equal(nodes.find(node => node.props.accessibilityLabel === 'Summary').props.accessibilityState.selected, true);
  assert.ok(nodes.some(node => node.props.children === 'Income received'));
  assert.ok(!nodes.some(node => node.props.children === 'Top income sources'));
  nodes.find(node => node.props.accessibilityLabel === 'Top categories').props.onPress(); nodes = h.render();
  assert.ok(nodes.some(node => node.props.children === 'Top income sources'));
  assert.ok(nodes.some(node => node.props.children === 'Top spending categories'));
  assert.ok(!nodes.some(node => node.props.children === 'Income received'));
  nodes.find(node => node.props.accessibilityLabel === 'Insights').props.onPress(); nodes = h.render();
  assert.ok(nodes.some(node => node.props.children === 'Salary was your top income source'));
  assert.ok(!nodes.some(node => node.props.children === 'Top income sources'));
  assert.equal(nodes.find(node => node.type === 'Month').props.value, '2026-11');
  assert.ok(nodes.some(node => node.props.label === 'Share recap'));
  nodes.find(node => node.type === 'Month').props.onChange('2026-10'); nodes = h.render();
  assert.ok(nodes.some(node => node.props.children === 'No income, spending or repayments recorded this month.'));
  assert.ok(!nodes.some(node => node.props.label === 'Share recap'));
});

test('a current-month-only user cannot preview or share an unfinished recap', () => {
  const h = harness('screens/monthly-recap-screen.tsx', { transactions: [record({ transactionDate: '2026-12-01' })] });
  const nodes = h.render();
  assert.equal(nodes.find(node => node.type === 'Month').props.value, '2026-11');
  assert.ok(!nodes.some(node => node.props.label === 'Share recap'));
});

test('sharing can include three income sources and spending categories, with a centered layout and no amount switch', () => {
  const rows = ['Salary', 'Allowance', 'Savings Interest', 'Gifts'].map((category, i) => record({ id: 'income-' + i, type: 'INCOME', category, amount: (i + 1) * 1000, transactionDate: '2026-11-09' }));
  rows.push(...['Meals', 'Transport', 'Fees', 'Drinks'].map((category, i) => record({ id: 'expense-' + i, category, amount: (i + 1) * 1000, transactionDate: '2026-11-09' })));
  const h = harness('components/recap/monthly-recap-share.tsx', { preview: true, transactions: rows });
  let nodes = h.render();
  assert.equal(nodes.find(node => node.props.accessibilityLabel === 'Hide amounts in the image').type, 'Pressable');
  nodes.find(node => node.props.accessibilityLabel === 'Top income sources').props.onValueChange(true);
  nodes.find(node => node.props.accessibilityLabel === 'Top spending categories').props.onValueChange(true); nodes = h.render();
  let text = nodes.filter(node => node.type === 'SvgText');
  assert.equal(text.filter(node => /^\d\. /.test(node.props.children)).length, 6);
  assert.ok(text.filter(node => /^\d\. /.test(node.props.children)).every(node => node.props.textAnchor === 'start'));
  assert.ok(text.some(node => node.props.textAnchor === 'end'));
  assert.ok(!JSON.stringify(text).includes('PRIVATE'));
  const viewHeight = Number(nodes.find(node => node.type === 'Svg').props.viewBox.split(' ').at(-1));
  assert.ok(text.every(node => node.props.y > 0 && node.props.y < viewHeight - 16));
  nodes.find(node => node.props.accessibilityLabel === 'Money spent').props.onValueChange(false);
  nodes.find(node => node.props.accessibilityLabel === 'Top spending categories').props.onValueChange(false); nodes = h.render();
  text = nodes.filter(node => node.type === 'SvgText');
  assert.ok(!text.some(node => node.props.children === 'Money spent'));
  assert.ok(text.filter(node => /^\d\. /.test(node.props.children)).every(node => node.props.textAnchor === 'start'));
  assert.ok(text.some(node => node.props.textAnchor === 'end'));
});


test('preview comes before size and detail controls, and entry counts lift figures within equal-size cards', () => {
  const h = harness('components/recap/monthly-recap-share.tsx', { preview: true });
  let nodes = h.render();
  const previewIndex = nodes.findIndex(node => node.props.accessibilityRole === 'image');
  const sizeIndex = nodes.findIndex(node => node.props.label === 'Post (4:5)');
  const detailsIndex = nodes.findIndex(node => node.props.accessibilityLabel === 'Income received');
  assert.ok(previewIndex < sizeIndex && sizeIndex < detailsIndex);
  assert.ok(!nodes.some(node => node.type === 'Rect' && node.props.fill === 'none'));
  const before = nodes.find(node => node.type === 'SvgText' && node.props.children === '\u20b198.76').props.y;
  const cardSizes = nodes.filter(node => node.type === 'Rect' && node.props.height === '144').map(node => [node.props.width, node.props.height]);
  assert.equal(cardSizes.length, 2);
  nodes.find(node => node.props.accessibilityLabel === 'Number of entries').props.onValueChange(true); nodes = h.render();
  const after = nodes.find(node => node.type === 'SvgText' && node.props.children === '\u20b198.76').props.y;
  assert.ok(after < before);
  assert.deepEqual(nodes.filter(node => node.type === 'Rect' && node.props.height === '144').map(node => [node.props.width, node.props.height]), cardSizes);
  nodes.find(node => node.props.accessibilityLabel === 'Number of entries').props.onValueChange(false); nodes = h.render();
  assert.equal(nodes.find(node => node.type === 'SvgText' && node.props.children === '\u20b198.76').props.y, before);
});


test('preview waits for a real layout and reports image failures without preventing cancellation', async () => {
  const h = harness('components/recap/monthly-recap-share.tsx', { preview: true });
  let nodes = h.render();
  nodes.find(node => node.props.label === 'Save image').props.onPress();
  nodes.find(node => node.type === 'Svg').props.onLayout({ nativeEvent: { layout: { width: 0, height: 0 } } });
  nodes.find(node => node.type === 'NativeImage').props.onError();
  nodes = h.render();
  assert.equal(nodes.find(node => node.props.label === 'Save image').props.disabled, true);
  assert.equal(nodes.find(node => node.props.label === 'Share').props.disabled, true);
  assert.ok(nodes.some(node => node.props.children === 'Could not load the preview image. Close and reopen this preview.'));
  assert.equal(h.captures(), 0);
  assert.equal(h.exports.length, 0);
  nodes.find(node => node.props.label === 'Cancel').props.onPress();
  assert.equal(h.closed(), 1);
});


test('partial first-month recap clearly labels its recorded coverage',()=>{
 const h=harness('screens/monthly-recap-screen.tsx');
 const text=JSON.stringify(h.render().filter(node=>node.type==='Text').map(node=>node.props.children));
 assert.match(text,/Based on your records from/);
 assert.match(text,/Nov 9/);
});
