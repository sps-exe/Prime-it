// Ad-hoc signature: without any, Apple silicon reports the download as "damaged".
const { execFileSync } = require('node:child_process');
const path = require('node:path');

exports.default = async ({ electronPlatformName, appOutDir, packager }) => {
    if (electronPlatformName !== 'darwin' || process.env.CSC_LINK) return; // a real certificate signs later
    execFileSync('codesign', ['--force', '--deep', '--sign', '-', path.join(appOutDir, `${packager.appInfo.productFilename}.app`)], { stdio: 'inherit' });
};
