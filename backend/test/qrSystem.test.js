const http = require('http');
const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { connectDB, closeDB } = require('../src/config/db');
const app = require('../src/app');
const QrToken = require('../src/models/QrToken');
const Task = require('../src/models/Task');
const { hashToken, encryptToken } = require('../src/utils/qrCrypto');

let server;
let BASE_URL;

const request = (path, method = 'GET', body = null, token = null) => {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (token) options.headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });
    req.on('error', (err) => reject(err));
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
};

const runQrSystemTests = async () => {
  console.log('\n======================================================');
  console.log('🧪 BHOJANSEVA 3-ROLE QR SYSTEM VERIFICATION SUITE');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;

  const assert = (cond, name, detail = '') => {
    if (cond) {
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${name} ${detail ? `- ${detail}` : ''}`);
      failed++;
    }
  };

  try {
    await connectDB();
    server = http.createServer(app);
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const port = server.address().port;
        BASE_URL = `http://127.0.0.1:${port}/api`;
        console.log(`Test server running on ephemeral port: ${port}`);
        resolve();
      });
    });

    const suffix = Date.now();

    // 0. Register Test Roles: Donor A, Donor B, NGO 1, NGO 2, Volunteer 1, Volunteer 2
    console.log('\n[SETUP] Registering test users for 3-role verification...');
    const [donorAReg, donorBReg, ngo1Reg, ngo2Reg, vol1Reg, vol2Reg] = await Promise.all([
      request('/auth/register', 'POST', {
        name: 'Donor A Alpha',
        email: `donor_a_${suffix}@test.com`,
        password: 'Password123!',
        phone: `+91 91${suffix.toString().slice(-8)}`,
        role: 'donor',
        organizationName: 'Alpha Kitchens',
        address: 'Drive-In Road, Ahmedabad',
      }),
      request('/auth/register', 'POST', {
        name: 'Donor B Beta',
        email: `donor_b_${suffix}@test.com`,
        password: 'Password123!',
        phone: `+91 92${suffix.toString().slice(-8)}`,
        role: 'donor',
        organizationName: 'Beta Bakers',
        address: 'CG Road, Ahmedabad',
      }),
      request('/auth/register', 'POST', {
        name: 'NGO 1 Sneha',
        email: `ngo_1_${suffix}@test.com`,
        password: 'Password123!',
        phone: `+91 93${suffix.toString().slice(-8)}`,
        role: 'recipient',
        organizationName: 'Sneha Child Care NGO',
        address: 'Paldi, Ahmedabad',
      }),
      request('/auth/register', 'POST', {
        name: 'NGO 2 Care',
        email: `ngo_2_${suffix}@test.com`,
        password: 'Password123!',
        phone: `+91 94${suffix.toString().slice(-8)}`,
        role: 'recipient',
        organizationName: 'Care Life Welfare',
        address: 'Vastrapur, Ahmedabad',
      }),
      request('/auth/register', 'POST', {
        name: 'Volunteer 1 Rahul',
        email: `vol_1_${suffix}@test.com`,
        password: 'Password123!',
        phone: `+91 95${suffix.toString().slice(-8)}`,
        role: 'volunteer',
        address: 'Navrangpura, Ahmedabad',
      }),
      request('/auth/register', 'POST', {
        name: 'Volunteer 2 Priya',
        email: `vol_2_${suffix}@test.com`,
        password: 'Password123!',
        phone: `+91 96${suffix.toString().slice(-8)}`,
        role: 'volunteer',
        address: 'Bopal, Ahmedabad',
      }),
    ]);

    const donorAToken = donorAReg.body.token;
    const donorBToken = donorBReg.body.token;
    const ngo1Token = ngo1Reg.body.token;
    const ngo2Token = ngo2Reg.body.token;
    const vol1Token = vol1Reg.body.token;
    const vol2Token = vol2Reg.body.token;

    assert(donorAToken && donorBToken && ngo1Token && ngo2Token && vol1Token && vol2Token, 'Setup: All test actors registered');

    // Create Donation 1 by Donor A
    const expiry = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
    const donationRes = await request(
      '/donations',
      'POST',
      {
        title: '30 Vegetable Biryani Boxes',
        category: 'cooked_meals',
        quantity: 30,
        unit: 'servings',
        peopleServed: 30,
        expiryTime: expiry,
        pickupAddress: 'Alpha Kitchens, Drive-In Road, Ahmedabad',
        coordinates: [72.53, 23.05],
      },
      donorAToken
    );
    const donationId = donationRes.body.donation?._id;
    assert(donationRes.status === 201 && donationId, 'Setup: Food donation created by Donor A');

    // NGO 1 requests Donation 1
    const reqRes = await request(
      '/requests',
      'POST',
      {
        donationId,
        requestedQuantity: 30,
        reason: 'Evening dinner distribution for shelter kids',
        peopleToFeed: 30,
        deliveryAddress: 'Sneha Child Care, Paldi, Ahmedabad',
      },
      ngo1Token
    );
    const requestId = reqRes.body.request?._id;
    assert(reqRes.status === 201 && requestId, 'Setup: Food requested by NGO 1');

    // Donor A approves the request -> creates Delivery Task
    const approveRes = await request(
      `/requests/${requestId}/status`,
      'PUT',
      { status: 'ACCEPTED', notes: 'Food packaged and waiting at front desk.' },
      donorAToken
    );
    const taskId = approveRes.body.task?._id;
    assert(approveRes.status === 200 && taskId, 'Setup: Donor A approves NGO 1 request & task created');

    // Volunteer 1 accepts Task
    const acceptTaskRes = await request(`/volunteer/tasks/${taskId}/accept`, 'PUT', {}, vol1Token);
    assert(acceptTaskRes.status === 200 && acceptTaskRes.body.task?.status === 'ACCEPTED', 'Setup: Volunteer 1 assigned to Task');

    console.log('\n--- EXECUTING 16 QR VERIFICATION TEST CONDITIONS ---');

    // Test 1: Pickup QR generation by donor (valid)
    const genPickupRes = await request(`/qr/tasks/${taskId}/pickup/generate`, 'POST', {}, donorAToken);
    const pickupToken = genPickupRes.body.token;
    let pickupPayload = {};
    try {
      pickupPayload = JSON.parse(genPickupRes.body.qrPayload);
    } catch (e) {}
    assert(
      genPickupRes.status === 200 &&
        pickupToken &&
        genPickupRes.body.purpose === 'PICKUP' &&
        pickupPayload.action === 'PICKUP',
      '1. Pickup QR generation by donor (valid token, purpose: PICKUP, action: PICKUP)'
    );

    // Test 2: Pickup QR generation by non-donor (unrelated donor or volunteer rejected)
    const unauthorizedGenRes = await request(`/qr/tasks/${taskId}/pickup/generate`, 'POST', {}, donorBToken);
    assert(unauthorizedGenRes.status === 403, '2. Pickup QR generation by non-owner donor rejected (403)');

    // Test 3: Pickup QR verification by non-assigned volunteer (rejected)
    const unassignedVerifyRes = await request(
      '/qr/pickup/verify',
      'POST',
      { token: pickupToken, taskId },
      vol2Token
    );
    assert(
      unassignedVerifyRes.status === 403,
      '3. Pickup QR verification by non-assigned volunteer rejected (403)'
    );

    // Test 4: Pickup QR verification by assigned volunteer (success, transitions to PICKED_UP)
    const vol1VerifyRes = await request(
      '/qr/pickup/verify',
      'POST',
      { token: pickupToken, taskId },
      vol1Token
    );
    assert(
      vol1VerifyRes.status === 200 &&
        vol1VerifyRes.body.task.status === 'PICKED_UP' &&
        vol1VerifyRes.body.task.pickupVerificationStatus === 'VERIFIED',
      '4. Pickup QR verification by assigned Volunteer 1 succeeds -> status PICKED_UP'
    );

    // Test 5: Pickup QR reuse after completion (rejected - already used)
    const replayPickupRes = await request(
      '/qr/pickup/verify',
      'POST',
      { token: pickupToken, taskId },
      vol1Token
    );
    assert(
      replayPickupRes.status === 409,
      '5. Pickup QR reuse rejected with 409 Conflict (already verified)'
    );

    // Test 6: Expired Pickup QR verification (rejected)
    // Create an artificial expired token in DB for testing
    const expiredRawToken = `EXPIRED_PICKUP_TOKEN_${Date.now()}`;
    const expiredTokenDoc = await QrToken.create({
      tokenHash: hashToken(expiredRawToken),
      encryptedToken: encryptToken(expiredRawToken),
      passId: 'BS-EXP-01',
      task: taskId,
      donation: donationId,
      request: requestId,
      purpose: 'PICKUP',
      issuedTo: donorAReg.body.user._id,
      expiresAt: new Date(Date.now() - 3600 * 1000), // 1 hour ago
      status: 'ACTIVE',
    });
    const expiredVerifyRes = await request(
      '/qr/pickup/verify',
      'POST',
      { token: expiredRawToken, taskId },
      vol1Token
    );
    assert(
      expiredVerifyRes.status === 400 && expiredVerifyRes.body.message?.includes('expired'),
      '6. Expired Pickup QR verification rejected (400 Expired)'
    );

    // Test 7: Delivery Pass access before pickup (create second unpicked task)
    const donation2Res = await request(
      '/donations',
      'POST',
      {
        title: '15 Sandwiches',
        category: 'cooked_meals',
        quantity: 15,
        unit: 'servings',
        peopleServed: 15,
        expiryTime: expiry,
        pickupAddress: 'Alpha Kitchens, Drive-In Road, Ahmedabad',
        coordinates: [72.53, 23.05],
      },
      donorAToken
    );
    const donation2Id = donation2Res.body.donation?._id;
    const req2Res = await request(
      '/requests',
      'POST',
      {
        donationId: donation2Id,
        requestedQuantity: 15,
        reason: 'Snack pack',
        deliveryAddress: 'Sneha Child Care, Paldi, Ahmedabad',
      },
      ngo1Token
    );
    const req2Id = req2Res.body.request?._id;
    const approve2Res = await request(`/requests/${req2Id}/status`, 'PUT', { status: 'ACCEPTED' }, donorAToken);
    const task2Id = approve2Res.body.task?._id;
    await request(`/volunteer/tasks/${task2Id}/accept`, 'PUT', {}, vol1Token);

    // Try to get delivery pass for task 2 before pickup
    const prematureDeliveryRes = await request(`/qr/tasks/${task2Id}/delivery`, 'GET', null, vol1Token);
    assert(
      prematureDeliveryRes.status === 400 && prematureDeliveryRes.body.message?.includes('pickup'),
      '7. Delivery Pass access before pickup rejected (400 Pickup not verified)'
    );

    // Test 8: Delivery Pass generation/access after pickup (success)
    const getDeliveryRes = await request(`/qr/tasks/${taskId}/delivery`, 'GET', null, vol1Token);
    const deliveryToken = getDeliveryRes.body.token;
    let deliveryPayload = {};
    try {
      deliveryPayload = JSON.parse(getDeliveryRes.body.qrPayload);
    } catch (e) {}
    assert(
      getDeliveryRes.status === 200 &&
        deliveryToken &&
        getDeliveryRes.body.purpose === 'DELIVERY' &&
        deliveryPayload.action === 'DELIVERY',
      '8. Delivery Pass retrieved after pickup (valid token, purpose: DELIVERY)'
    );

    // Test 9: Delivery Pass verification by non-assigned NGO (rejected)
    const unassignedNgoVerifyRes = await request(
      '/qr/delivery/verify',
      'POST',
      { token: deliveryToken, taskId },
      ngo2Token
    );
    assert(
      unassignedNgoVerifyRes.status === 403,
      '9. Delivery Pass verification by non-assigned NGO 2 rejected (403)'
    );

    // Test 10: Delivery Pass verification by assigned NGO 1 (success, status -> DELIVERED)
    const assignedNgoVerifyRes = await request(
      '/qr/delivery/verify',
      'POST',
      { token: deliveryToken, taskId },
      ngo1Token
    );
    assert(
      assignedNgoVerifyRes.status === 200 &&
        assignedNgoVerifyRes.body.task.status === 'DELIVERED' &&
        assignedNgoVerifyRes.body.task.deliveryVerificationStatus === 'VERIFIED' &&
        assignedNgoVerifyRes.body.task.trackingActive === false,
      '10. Delivery Pass verification by assigned NGO 1 succeeds -> DELIVERED & tracking stopped'
    );

    // Test 11: Delivery Pass reuse after delivery (rejected)
    const replayDeliveryRes = await request(
      '/qr/delivery/verify',
      'POST',
      { token: deliveryToken, taskId },
      ngo1Token
    );
    assert(
      replayDeliveryRes.status === 409,
      '11. Delivery Pass reuse rejected with 409 Conflict (already verified)'
    );

    // Test 12: Volunteer ID generation by volunteer (success)
    const volIdGenRes = await request('/qr/volunteer-id', 'GET', null, vol1Token);
    const volIdToken = volIdGenRes.body.token;
    let volIdPayload = {};
    try {
      volIdPayload = JSON.parse(volIdGenRes.body.qrPayload);
    } catch (e) {}
    assert(
      volIdGenRes.status === 200 &&
        volIdToken &&
        volIdGenRes.body.purpose === 'VOLUNTEER_ID' &&
        volIdGenRes.body.volunteer?.name === 'Volunteer 1 Rahul' &&
        volIdPayload.purpose === 'VOLUNTEER_ID',
      '12. Volunteer ID generation by Volunteer 1 (purpose: VOLUNTEER_ID, payload valid)'
    );

    // Test 13: Volunteer ID verification by Donor A (success, returns volunteer info)
    const donorVerifyVolRes = await request(
      '/qr/volunteer-id/verify',
      'POST',
      { token: volIdToken },
      donorAToken
    );
    assert(
      donorVerifyVolRes.status === 200 &&
        donorVerifyVolRes.body.purpose === 'VOLUNTEER_ID' &&
        donorVerifyVolRes.body.volunteer?.name === 'Volunteer 1 Rahul' &&
        donorVerifyVolRes.body.volunteer?.isActive !== false,
      '13. Volunteer ID verification by Donor A returns valid volunteer identity badge'
    );

    // Test 14: Volunteer ID verification by NGO 1 (success, returns volunteer info)
    const ngoVerifyVolRes = await request(
      '/qr/volunteer-id/verify',
      'POST',
      { token: volIdToken },
      ngo1Token
    );
    assert(
      ngoVerifyVolRes.status === 200 &&
        ngoVerifyVolRes.body.purpose === 'VOLUNTEER_ID' &&
        ngoVerifyVolRes.body.volunteer?.name === 'Volunteer 1 Rahul',
      '14. Volunteer ID verification by NGO 1 returns valid volunteer identity badge'
    );

    // Test 15: Volunteer ID verification does NOT change task status
    const taskAfterVolId = await Task.findById(taskId);
    assert(
      taskAfterVolId.status === 'DELIVERED' && taskAfterVolId.deliveryVerificationStatus === 'VERIFIED',
      '15. Volunteer ID verification leaves task status completely unaffected (remains DELIVERED)'
    );

    // Test 16: Invalid / tampered token verification (rejected)
    // Use task2 (which has not been delivered) to verify invalid delivery token rejection
    const tamperedRes = await Promise.all([
      request('/qr/pickup/verify', 'POST', { token: 'TAMPERED_FAKE_TOKEN_ABC', taskId: task2Id }, vol1Token),
      request('/qr/delivery/verify', 'POST', { token: 'TAMPERED_FAKE_TOKEN_XYZ', taskId: task2Id }, ngo1Token),
      request('/qr/volunteer-id/verify', 'POST', { token: 'TAMPERED_FAKE_VOL_ID' }, donorAToken),
    ]);
    const allRejected = tamperedRes.every((r) => r.status === 400 || r.status === 404);
    assert(
      allRejected,
      `16. Tampered/invalid tokens rejected across all 3 verification endpoints (Statuses: ${tamperedRes.map((r) => r.status).join(', ')})`
    );

    console.log('\n======================================================');
    console.log(`TEST SUITE COMPLETE: ${passed} PASSED, ${failed} FAILED`);
    console.log('======================================================\n');
  } catch (err) {
    console.error('Test suite error:', err);
    failed++;
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closeDB();
    process.exit(failed > 0 ? 1 : 0);
  }
};

runQrSystemTests();
