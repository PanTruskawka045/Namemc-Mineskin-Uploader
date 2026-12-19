const assert = require("node:assert/strict");
const vm = require("node:vm");
const { source, manifest, localeMessages, skinId } = require("./fixtures.cjs");

function pageTools({ pathname = `/skin/${skinId}`, viewerId = skinId, sendMessage, nestedControls = false, writeText = async () => {}, locale = "pl" } = {}) {
  const elements = [];
  const observers = [];
  const makeElement = tag => {
    const attributes = {};
    const element = {
      tag, children: [], disabled: false, hidden: false, open: false, value: "", textContent: "",
      focus() {},
      select() { this.selected = true; },
      setAttribute(name, value) {
        attributes[name] = value;
        for (const observer of observers) {
          if (observer.target === this && observer.options.attributeFilter.includes(name)) observer.callback();
        }
      },
      getAttribute: name => attributes[name] ?? null,
      closest() { return null; },
      querySelector() { return null; },
      append(...children) { this.children.push(...children); },
      after(child) { this.insertedAfter = child; },
      showModal() { this.open = true; },
      close() { this.open = false; },
      addEventListener(type, handler) { this[type] = handler; }
    };
    elements.push(element);
    return element;
  };
  const body = makeElement("body");
  const controls = makeElement("div");
  const controlWrapper = nestedControls ? makeElement("div") : controls;
  const reference = makeElement("button");
  reference.parentElement = controlWrapper;
  reference.closest = selector => selector === ".position-absolute" ? controls : null;
  const frame = makeElement("div");
  frame.querySelector = selector => selector === "#elytra-btn" ? reference : null;
  const viewer = makeElement("canvas");
  viewer.closest = () => frame;
  viewer.setAttribute("data-id", viewerId);
  const messages = [];
  const documentEvents = {};
  const context = vm.createContext({
    location: { pathname },
    navigator: { clipboard: { writeText } },
    document: {
      body, hidden: false,
      getElementById: id => elements.find(element => element.id === id),
      querySelector: selector => selector.startsWith("canvas.") ? viewer : null,
      createElement: makeElement,
      addEventListener(type, handler) { documentEvents[type] = handler; }
    },
    chrome: { i18n: localeMessages(locale), runtime: {
      getURL: path => `chrome-extension://test/${path}`,
      sendMessage: async message => {
        messages.push(JSON.parse(JSON.stringify(message)));
        return sendMessage(message);
      }
    } },
    setTimeout: resolve => resolve(),
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target, options) { Object.assign(this, { target, options }); observers.push(this); }
    }
  });
  for (let injection = 0; injection < 2; injection++) {
    for (const file of manifest.content_scripts[0].js) {
      vm.runInContext(source(file), context, { filename: file });
    }
  }
  const row = (nestedControls ? controlWrapper : reference).insertedAfter;
  assert.equal(row.children.length, 1);
  assert.equal(controls.children.length, 0);
  assert.equal(body.children.length, 1);
  const trigger = row.children[0];
  const dialog = body.children[0];
  const [header, selected, status, resultPanel, actions] = dialog.children;
  const [upload, png, settings] = actions.children;
  const [link, fields] = resultPanel.children;
  const [, textureRow, , signatureRow] = fields.children;
  const [textureField, textureCopy] = textureRow.children;
  const [signatureField, signatureCopy] = signatureRow.children;
  return { trigger, dialog, close: header.children[1], selected, upload, png, settings, status,
    resultPanel, link, fields, textureField, signatureField, textureCopy, signatureCopy, viewer, messages, documentEvents };
}

module.exports = { pageTools };
