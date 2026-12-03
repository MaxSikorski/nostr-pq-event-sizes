import { parseArgs } from 'node:util';
import { defaults, measure } from './src/size.mjs';

const help = `Usage: node cli.mjs [--profile revised|original] [--devices ACTIVE] [--retired N] [--limit BYTES] [--root NAME]
                    [--no-expiry] [--no-next-root] [--json | --fixture]
Revised (default): slh-dsa-sha2-256s or ml-dsa-87. Original: ml-dsa-87 or slh-dsa-128s.
Defaults: 30 active devices, 0 retired. The combined maximum is 1000.
Omit --limit for unknown. --fixture writes the exact message without a trailing newline.`;
function integer(value, label) {
  if (!/^\d+$/.test(value)) throw new Error(label + ' must be a whole number.');
  return Number(value);
}

try {
  const { values } = parseArgs({ options: {
    profile: { type: 'string' }, retired: { type: 'string' },
    devices: { type: 'string' }, limit: { type: 'string' }, root: { type: 'string' },
    'no-expiry': { type: 'boolean' }, 'no-next-root': { type: 'boolean' },
    json: { type: 'boolean' }, fixture: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }
  } });
  if (values.help) {
    console.log(help);
  } else {
    if (values.json && values.fixture) throw new Error('Choose one output format.');
    const { report, message } = measure({
      devices: integer(values.devices ?? String(defaults.devices), 'Device count'),
      profile: values.profile ?? defaults.profile, retired: integer(values.retired ?? '0', 'Retired count'),
      root: values.root, limit: values.limit === undefined ? null : integer(values.limit, 'Limit'),
      expiry: !values['no-expiry'], nextRoot: !values['no-next-root']
    });
    if (values.fixture) process.stdout.write(message);
    else if (values.json) console.log(JSON.stringify(report, null, 2));
    else {
      console.log(`Message: ${report.messageBytes} bytes (event: ${report.eventBytes}, wrapper: ${report.wrapperBytes})`);
      console.log(`Draft: ${report.revision.slice(0,7)} | Active: ${report.devices} | Retired: ${report.retired ?? 0} | Tags: ${report.tags} | Root: ${report.root}`);
      console.log(report.limit === null ? 'Size budget: unknown' :
        `Size budget: ${report.fits ? 'fits' : 'over'} (${Math.abs(report.remainingBytes)} bytes ${report.fits ? 'remaining' : 'over limit'})`);
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
