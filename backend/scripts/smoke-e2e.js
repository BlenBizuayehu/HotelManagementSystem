// End-to-end smoke run of the flows the new frontend uses, against a real HTTP server
// (in-memory MongoDB, seeded, DEMO_MODE=true). Never touches a real database.
// Usage (from backend/): npm run smoke
const path = require('path');
const crypto = require('crypto');
const backend = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const req = (m) => require(require.resolve(m, { paths: [backend] }));

process.env.DEMO_MODE = 'true';
process.env.JWT_SECRET = 'smoke-secret';
process.env.JWT_REFRESH_SECRET = 'smoke-refresh';
process.env.SEED_ADMIN_PASSWORD = 'Admin@12345';
process.env.SEED_MANAGER_PASSWORD = 'Manager@12345';

const ORIGIN = 'https://hotel-management-system-one-psi.vercel.app';
let BASE;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

async function call(method, p, { token, sandbox, body } = {}) {
  const headers = { Origin: ORIGIN, Accept: 'application/json' };
  if (sandbox) headers['X-Demo-Sandbox'] = sandbox;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + p, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json, headers: res.headers };
}

(async () => {
  const { MongoMemoryServer } = req('mongodb-memory-server');
  const mongoose = req('mongoose');
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const { seedDemoData } = require(path.join(backend, 'services/demoSeed'));
  await seedDemoData({ log: () => {} });
  const app = require(path.join(backend, 'app'));
  const server = app.listen(0);
  BASE = `http://127.0.0.1:${server.address().port}/api`;

  try {
    // CORS preflight from the Vercel origin with the sandbox header
    const pre = await fetch(BASE + '/bookings', { method: 'OPTIONS', headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,x-demo-sandbox,authorization' } });
    check('CORS preflight allows the Vercel origin and X-Demo-Sandbox', pre.status === 204 && /x-demo-sandbox/i.test(pre.headers.get('access-control-allow-headers') || ''));

    const health = await call('GET', '/health');
    check('GET /health', health.status === 200 && health.body.demoMode === true);

    // Public website
    const sandbox = crypto.randomBytes(16).toString('hex');
    const rooms = await call('GET', '/rooms', { sandbox });
    check('Home/rooms: public room list', rooms.status === 200 && rooms.body.length === 12 && !('maintenanceRequests' in rooms.body[0]));
    const avail = await call('GET', `/rooms/available?checkInDate=${day(20)}&checkOutDate=${day(23)}&guests=2`, { sandbox });
    check('Rooms page: availability with stay prices', avail.status === 200 && avail.body.length > 0 && avail.body[0].stayTotal > 0 && avail.body[0].nights === 3);
    const room = avail.body[0];
    const booked = await call('POST', '/bookings', { sandbox, body: { roomId: room._id, checkIn: day(20), checkOut: day(23), numberOfGuests: 2, guestName: 'Smoke Tester', guestEmail: 'smoke@example.com', guestPhone: '+251 911 000 000', specialRequests: 'Quiet room' } });
    check('Room page: reservation request', booked.status === 201 && booked.body.status === 'Pending' && /^BK-/.test(booked.body.bookingReference));
    const again = await call('GET', `/rooms/available?checkInDate=${day(20)}&checkOutDate=${day(23)}&guests=2`, { sandbox });
    check('Booked room is no longer offered to the same visitor', !again.body.some(r => r._id === room._id));
    const services = await call('GET', '/services', { sandbox });
    const svc = await call('POST', '/service-bookings', { sandbox, body: { service: services.body[0]._id, guestName: 'Smoke Tester', guestEmail: 'smoke@example.com', bookingDate: day(2), bookingTime: '10:00' } });
    check('Experiences: service request', svc.status === 201);
    const story = await call('POST', '/testimonials', { sandbox, body: { name: 'Smoke', location: 'Test', rating: 5, comment: 'Lovely stay, everything worked.' } });
    check('Stories: share a review', story.status === 201);
    const sub = await call('POST', '/subscribe', { sandbox, body: { email: 'smoke@example.com' } });
    check('Footer: newsletter', sub.status === 201 || sub.status === 200);
    const posts = await call('GET', '/posts', { sandbox });
    check('Journal: posts', posts.status === 200 && Array.isArray(posts.body));

    // Demo login with the same sandbox: the website booking is at the front desk
    const demo = await call('POST', '/auth/demo', { body: { sandboxId: sandbox } });
    check('Login: one-click demo', demo.status === 200 && demo.body.demo.sandboxId === sandbox && demo.body.user.role === 'Admin');
    const token = demo.body.token;
    const pwd = await call('POST', '/auth/login', { body: { username: 'demo', password: 'Demo@1234', sandboxId: sandbox } });
    check('Login: displayed demo credentials work', pwd.status === 200 && pwd.body.demo.sandboxId === sandbox);

    const list = await call('GET', '/bookings?limit=1000', { token });
    check('Reservations: website booking visible after demo login', list.body.some(b => b._id === booked.body._id));
    const stats = await call('GET', '/reports/dashboard', { token });
    check('Dashboard stats', stats.status === 200 && stats.body.totalRooms === 12 && typeof stats.body.occupancyRate === 'number');
    const board = await call('GET', '/rooms', { token });
    check('Dashboard room board has occupancy', board.body.every(r => r.occupancy && r.occupancy.state));
    const rev = await call('GET', `/reports/revenue?startDate=${day(-13)}&endDate=${day(1)}&groupBy=day`, { token });
    check('Dashboard revenue chart data', rev.status === 200 && rev.body.totalRevenue > 0);

    // Front desk lifecycle on the website booking: confirm -> (dates in future: check-in refused)
    const conf = await call('PATCH', `/bookings/${booked.body._id}/status`, { token, body: { status: 'Confirmed' } });
    check('Drawer: confirm reservation', conf.status === 200 && conf.body.status === 'Confirmed');
    const early = await call('PATCH', `/bookings/${booked.body._id}/status`, { token, body: { status: 'Checked In' } });
    check('Drawer: early check-in refused with a clear message', early.status === 400 && /arrival date/.test(early.body.message));
    const freeRooms = await call('GET', `/rooms/available?checkInDate=${day(20)}&checkOutDate=${day(23)}&guests=2`, { token });
    const move = await call('PATCH', `/bookings/${booked.body._id}/assign-room`, { token, body: { roomId: freeRooms.body[0]._id } });
    check('Drawer: move/upgrade room', move.status === 200 && move.body.roomNumber === freeRooms.body[0].roomNumber);

    // Starter arrival: check in, charge, pay, check out, invoice
    const arrival = list.body.find(b => b.notes === 'demo-starter' && b.status === 'Confirmed');
    const ci = await call('PATCH', `/bookings/${arrival._id}/status`, { token, body: { status: 'Checked In' } });
    check('Dashboard: check in a starter arrival', ci.status === 200);
    const charge = await call('POST', `/bookings/${arrival._id}/service-charge`, { token, body: { chargeType: 'restaurant', amount: 42.5 } });
    check('Folio: post a charge', charge.status === 200 && charge.body.restaurantCharges === 42.5);
    const pay = await call('POST', `/bookings/${arrival._id}/payments`, { token, body: { amount: charge.body.totalAmount, method: 'Card', reference: 'T-1' } });
    check('Folio: take full payment', pay.status === 201 && pay.body.paymentStatus === 'Paid');
    const co = await call('PATCH', `/bookings/${arrival._id}/status`, { token, body: { status: 'Checked Out' } });
    check('Drawer: check out', co.status === 200 && co.body.status === 'Checked Out');
    const inv = await call('GET', `/bookings/${arrival._id}/invoice`, { token });
    check('Invoice: totals and zero balance', inv.status === 200 && inv.body.balanceDue === 0 && inv.body.items.some(i => i.description === 'Restaurant'));

    // Housekeeping: starter task + generated checkout clean
    const tasks = await call('GET', '/housekeeping/tasks', { token });
    const own = tasks.body.filter(t => t.demoSessionId === sandbox);
    check('Housekeeping: own tasks incl. checkout clean', own.length >= 3 && own.some(t => t.taskType === 'Checkout Clean'));
    const clean = own.find(t => t.taskType === 'Checkout Clean');
    const done = await call('PATCH', `/housekeeping/tasks/${clean._id}/status`, { token, body: { status: 'Completed' } });
    const insp = await call('PATCH', `/housekeeping/tasks/${clean._id}/inspect`, { token, body: { passed: true } });
    check('Housekeeping: complete and inspect', done.status === 200 && insp.status === 200 && insp.body.status === 'Inspected');
    const sampleTask = tasks.body.find(t => !t.demoSessionId);
    const blocked = await call('PATCH', `/housekeeping/tasks/${sampleTask._id}/status`, { token, body: { status: 'In Progress' } });
    check('Sample records stay protected (403)', blocked.status === 403);

    // Front-desk new booking, cancel
    const fd = await call('POST', '/bookings', { token, body: { roomId: freeRooms.body[1]._id, checkIn: day(30), checkOut: day(31), numberOfGuests: 1, guestName: 'Walk In', guestEmail: 'walkin@example.com', guestPhone: '+251 911 111 111', status: 'Confirmed', bookingSource: 'Phone' } });
    check('New reservation modal: confirmed phone booking', fd.status === 201 && fd.body.status === 'Confirmed' && fd.body.bookingSource === 'Phone');
    const cancel = await call('PATCH', `/bookings/${fd.body._id}/status`, { token, body: { status: 'Cancelled', cancellationReason: 'Changed plans', cancelledBy: 'Guest' } });
    check('Drawer: cancel with reason', cancel.status === 200 && cancel.body.cancellationReason === 'Changed plans');

    // Rooms CRUD + maintenance on an own room
    const newRoom = await call('POST', '/rooms', { token, body: { name: 'Smoke Loft', roomNumber: 'S1', roomType: 'Suite', description: 'Test', basePricePerNight: 250, capacity: 2, amenities: 'Wifi, Bath' } });
    const mt = await call('POST', `/rooms/${newRoom.body._id}/maintenance`, { token, body: { issue: 'Leaking tap', priority: 'High' } });
    const reqId = mt.body.maintenanceRequests[0]._id;
    const fixed = await call('PATCH', `/rooms/${newRoom.body._id}/maintenance/${reqId}`, { token, body: { status: 'Resolved' } });
    const edited = await call('PUT', `/rooms/${newRoom.body._id}`, { token, body: { basePricePerNight: 275 } });
    const del = await call('DELETE', `/rooms/${newRoom.body._id}`, { token });
    check('Rooms: create, maintenance block/resolve, edit, delete', newRoom.status === 201 && mt.body.isMaintenanceBlocked === true && fixed.body.isMaintenanceBlocked === false && edited.body.basePricePerNight === 275 && del.status === 200);

    // Guests
    const g = await call('POST', '/guests', { token, body: { firstName: 'Gia', lastName: 'Test', email: 'gia@example.com', phone: '+251 911 222 222' } });
    const gs = await call('GET', '/guests?search=gia', { token });
    const gd = await call('GET', `/guests/${g.body._id}`, { token });
    const pts = await call('POST', `/guests/${g.body._id}/loyalty/points`, { token, body: { points: 600 } });
    check('Guests: create, search, profile, loyalty tier', g.status === 201 && gs.body.length === 1 && gd.body.guest && pts.body.loyaltyTier === 'Silver');

    // Staff, rota, inventory, services, content, reports, AI status
    const emp = await call('POST', '/employees', { token, body: { name: 'Eli Test', role: 'Staff', department: 'Housekeeping', contactInfo: { email: 'eli@example.com' } } });
    const shifts = await call('GET', '/shifts', { token });
    const sched = await call('POST', '/schedules', { token, body: { employeeId: emp.body._id, date: day(1), shift: shifts.body[0]._id } });
    const rv = await call('POST', `/employees/${emp.body._id}/reviews`, { token, body: { reviewer: 'Manager', rating: 4, comment: 'Good work' } });
    const left = await call('DELETE', `/employees/${emp.body._id}`, { token });
    const back = await call('PATCH', `/employees/${emp.body._id}/restore`, { token });
    check('Staff & rota: hire, schedule, review, leave, restore', emp.status === 201 && sched.status === 201 && rv.body.performanceMetrics.rating === 4 && left.status === 200 && back.status === 200);
    const item = await call('POST', '/inventory', { token, body: { name: 'Smoke candles', category: 'Amenities', unit: 'pieces', stock: 5, reorderThreshold: 10 } });
    const adj = await call('PATCH', `/inventory/${item.body._id}`, { token, body: { stock: 25 } });
    const csv = await call('GET', '/inventory/export', { token });
    const invList = await call('GET', '/inventory?limit=500&sortBy=name', { token });
    check('Inventory: add, restock, list, CSV export', item.body.status === 'Low Stock' && adj.body.status === 'In Stock' && typeof csv.body === 'string' && csv.body.includes('Smoke candles') && invList.body.items.length >= 11);
    const service = await call('POST', '/services', { token, body: { name: 'Smoke Yoga', category: 'Gym', description: 'Morning yoga', price: 20, duration: 60, isAvailable: true } });
    const paused = await call('PUT', `/services/${service.body._id}`, { token, body: { isAvailable: false } });
    const sbs = await call('GET', '/service-bookings', { token });
    const ownSb = sbs.body.find(b => b.demoSessionId === sandbox);
    const sbDone = await call('PATCH', `/service-bookings/${ownSb._id}/status`, { token, body: { status: 'Completed' } });
    const sbPaid = await call('PUT', `/service-bookings/${ownSb._id}`, { token, body: { paymentStatus: 'Paid' } });
    const spa = await call('POST', '/spa-gym', { token, body: { service: 'Fitness Centre', guestName: 'Smoke', time: '07:00', status: 'Confirmed' } });
    check('Services: catalogue edit, appointment complete/paid, spa log', service.status === 201 && paused.body.isAvailable === false && sbDone.body.status === 'Completed' && sbPaid.body.paymentStatus === 'Paid' && spa.status === 201);
    const post = await call('POST', '/posts', { token, body: { title: 'Smoke post', author: 'QA', imageUrl: 'https://example.com/a.jpg', content: 'Hello', isFeatured: true } });
    const reviews = await call('GET', '/testimonials', { token });
    const delReview = await call('DELETE', `/testimonials/${story.body._id}`, { token });
    check('Content: publish story, moderate own review', post.status === 201 && reviews.body.some(t => t._id === story.body._id) && delReview.status === 200);
    const occ = await call('GET', `/reports/occupancy?startDate=${day(-29)}&endDate=${day(1)}`, { token });
    const usage = await call('GET', `/reports/service-usage?startDate=${day(-29)}&endDate=${day(1)}`, { token });
    const perf = await call('GET', `/reports/staff-performance?startDate=${day(-29)}&endDate=${day(1)}`, { token });
    const invRep = await call('GET', '/reports/inventory', { token });
    check('Reports: occupancy (<=100%), services, staff, stock', occ.status === 200 && occ.body.averageOccupancy <= 100 && Object.values(occ.body.occupancyByDay).every(d => Number(d.occupancyRate) <= 100) && usage.status === 200 && perf.status === 200 && invRep.status === 200);
    const ai = await call('GET', '/gemini/status', { token });
    check('AI assistant status endpoint', ai.status === 200 && typeof ai.body.enabled === 'boolean', `enabled=${ai.body.enabled}`);

    // Isolation: anonymous visitors and real staff do not see any of this
    const anonStories = await call('GET', '/testimonials');
    const admin = await call('POST', '/auth/login', { body: { username: 'admin', password: 'Admin@12345' } });
    const adminBookings = await call('GET', '/bookings?limit=1000', { token: admin.body.token });
    check('Isolation: visitor data invisible to others and to real staff', !anonStories.body.some(t => t.name === 'Smoke') && !adminBookings.body.some(b => b._id === booked.body._id));
    const forged = await call('POST', '/testimonials', { token: 'forged.token.value', body: { name: 'Forger', location: 'Nowhere', rating: 1, comment: 'Trying to reach shared data.' } });
    const anonAfter = await call('GET', '/testimonials');
    check('Forged bearer token cannot write shared data', forged.status === 201 && !anonAfter.body.some(t => t.name === 'Forger'));
    const redos = await call('GET', '/services?search=(a%2B)%2B%24');
    check('Service search treats input as text', redos.status === 200);
  } catch (err) {
    check('Unexpected error', false, err.stack);
  } finally {
    server.close();
    await mongoose.disconnect();
    await mongo.stop();
    const failed = results.filter(r => !r.ok).length;
    console.log(`\n${results.length - failed}/${results.length} checks passed`);
    process.exit(failed ? 1 : 0);
  }
})();
