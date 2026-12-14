"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.run = run;
const extension_test_1 = require("./extension.test");
async function run() {
    await (0, extension_test_1.runSmokeTest)();
    console.log('Flurry Electron smoke test passed.');
}
//# sourceMappingURL=index.js.map