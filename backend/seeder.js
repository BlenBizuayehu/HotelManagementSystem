// Demo data command line.
//
//   npm run seed                      Create or refresh the sample data (safe to repeat).
//   npm run seed -- --check           Report what would need attention; writes nothing.
//   npm run seed -- --sync-indexes    Also rebuild indexes whose definition changed.
//   npm run seed:remove -- --yes      Remove sample records and the demo account only.
//   npm run seed:purge -- --yes       Remove records created by demo visitors now
//                                     (they also expire on their own).
//
// The seeder never deletes or edits records that it did not create. See services/demoSeed.js.

const dotenv = require('dotenv');
dotenv.config();

const mongoose = require('mongoose');
const { seedDemoData, removeDemoData, purgeSandboxes, checkIndexes, syncIndexes, DEMO_USERNAME, DEMO_PASSWORD } = require('./services/demoSeed');

const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const log = (...parts) => console.log(...parts);

const describeTarget = () => {
  const conn = mongoose.connection;
  return `database "${conn.name}" on ${conn.host}`;
};

const printReport = (report) => {
  log(`Created ${report.created}, updated ${report.updated}.`);
  if (report.skipped.length) {
    log('Skipped:');
    report.skipped.forEach(line => log(`  - ${line}`));
  }
};

const main = async () => {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is not set. Copy backend/.env.example to backend/.env and fill it in.');
    process.exit(1);
  }
  if (has('-d')) {
    console.error('The old "-d" flag (which emptied whole collections) has been removed. Use "npm run seed:remove -- --yes", which removes sample records only.');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  log(`Connected to ${describeTarget()}.`);

  if (has('--remove-demo')) {
    if (!has('--yes')) { console.error('Add --yes to confirm removing the sample records and the demo account.'); process.exit(1); }
    const removed = await removeDemoData();
    log('Removed sample records:', removed);
    return;
  }

  if (has('--purge-sandboxes')) {
    if (!has('--yes')) { console.error('Add --yes to confirm removing records created by demo visitors.'); process.exit(1); }
    const removed = await purgeSandboxes();
    log('Removed visitor sandbox records:', removed);
    return;
  }

  const pending = await checkIndexes();
  const needsDrop = pending.filter(p => p.toDrop && p.toDrop.length);
  if (needsDrop.length) {
    log('Indexes whose definition changed (will be dropped and rebuilt with --sync-indexes):');
    needsDrop.forEach(p => log(`  ${p.model}: ${p.toDrop.join(', ')}`));
  }
  pending.filter(p => p.error).forEach(p => log(`  ${p.model}: could not compare indexes (${p.error})`));
  const newIndexes = pending.reduce((sum, p) => sum + ((p.toCreate && p.toCreate.length) || 0), 0);
  if (newIndexes) log(`${newIndexes} new index(es) will be created automatically.`);

  if (has('--check')) {
    log('Check only: nothing was written.');
    return;
  }

  if (needsDrop.length && !has('--sync-indexes')) {
    console.error('\nSome existing indexes differ from the schema (listed above). Rebuilding them drops and recreates those indexes; no documents are deleted.');
    console.error('Run again with --sync-indexes to allow it. Nothing has been written.');
    process.exit(1);
  }
  if (has('--sync-indexes')) {
    log('Rebuilding indexes...');
    await syncIndexes(log);
  }

  const report = await seedDemoData({ log });
  printReport(report);
  log(`Public demo login: ${DEMO_USERNAME} / ${DEMO_PASSWORD} (sandboxed; visitors cannot change sample data).`);
};

main()
  .then(() => mongoose.disconnect())
  .catch(async (error) => {
    console.error(`Seeding failed: ${error.message}`);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
