const http = require('http');

const BASE_URL = 'http://127.0.0.1:5000/api';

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

const runWorkflowTests = async () => {
  console.log('\n======================================================');
  console.log('🧪 BHOJANSEVA VOLUNTEER WORKFLOW, QR & TRACKING TESTS');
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

  const suffix = Date.now();

  try {
    // Register Donor, NGO 1, NGO 2 (unrelated), Volunteer 1, Volunteer 2
    const [donorReg, ngo1Reg, ngo2Reg, vol1Reg, vol2Reg] = await Promise.all([
      request('/auth/register', 'POST', {
        name: 'Workflow Donor',
        email: `w_donor_${suffix}@test.com`,
        password: 'Password123!',
        phone: '+91 9000000001',
        role: 'donor',
        address: 'SG Highway, Ahmedabad',
        coordinates: [72.5074, 23.0338],
      }),
      request('/auth/register', 'POST', {
        name: 'Workflow NGO 1',
        email: `w_ngo1_${suffix}@test.com`,
        password: 'Password123!',
        phone: '+91 9000000002',
        role: 'recipient',
        organizationName: 'Asha Shelter',
        address: 'Paldi, Ahmedabad',
        coordinates: [72.5644, 23.0125],
      }),
      request('/auth/register', 'POST', {
        name: 'Unrelated NGO 2',
        email: `w_ngo2_${suffix}@test.com`,
        password: 'Password123!',
        phone: '+91 9000000003',
        role: 'recipient',
        organizationName: 'Other Shelter',
        address: 'Satellite, Ahmedabad',
      }),
      request('/auth/register', 'POST', {
        name: 'Volunteer One',
        email: `w_vol1_${suffix}@test.com`,
        password: 'Password123!',
        phone: '+91 9000000004',
        role: 'volunteer',
      }),
      request('/auth/register', 'POST', {
        name: 'Volunteer Two',
        email: `w_vol2_${suffix}@test.com`,
        password: 'Password123!',
        phone: '+91 9000000005',
        role: 'volunteer',
      }),
    ]);

    const donorToken = donorReg.body.token;
    const ngo1Token = ngo1Reg.body.token;
    const ngo2Token = ngo2Reg.body.token;
    const vol1Token = vol1Reg.body.token;
    const vol2Token = vol2Reg.body.token;

    assert(donorToken && ngo1Token && ngo2Token && vol1Token && vol2Token, 'All 5 test users registered');

    // 1. Donor creates donation
    const donRes = await request(
      '/donations',
      'POST',
      {
        title: 'Fresh Rotis & Sabzi',
        category: 'cooked_meals',
        quantity: 40,
        unit: 'servings',
        peopleServed: 40,
        expiryTime: new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
        pickupAddress: 'SG Highway, Ahmedabad',
        coordinates: [72.5074, 23.0338],
      },
      donorToken
    );
    const donationId = donRes.body.donation?._id;
    assert(donRes.status === 201 && donationId, '1. Donor creates donation');

    // 2. NGO 1 requests donation
    const reqRes = await request(
      '/requests',
      'POST',
      {
        donationId,
        requestedQuantity: 40,
        peopleToFeed: 40,
        deliveryAddress: 'Paldi, Ahmedabad',
      },
      ngo1Token
    );
    const requestId = reqRes.body.request?._id;
    assert(reqRes.status === 201 && requestId, '2. NGO requests donation');

    // 3. Donor approves request -> creates exactly 1 task
    const approveRes = await request(
      `/requests/${requestId}/status`,
      'PUT',
      { status: 'ACCEPTED' },
      donorToken
    );
    const taskId = approveRes.body.task?._id;
    assert(approveRes.status === 200 && taskId, '3. Donor approves request & task created');

    // 4. Duplicate approval rejected
    const dupApproveRes = await request(
      `/requests/${requestId}/status`,
      'PUT',
      { status: 'ACCEPTED' },
      donorToken
    );
    assert(dupApproveRes.status === 400, '4. Duplicate request approval rejected');

    // 5. Volunteer sees available mission
    const availRes = await request('/volunteer/available-tasks', 'GET', null, vol1Token);
    assert(
      availRes.status === 200 && availRes.body.tasks.some((t) => t._id === taskId),
      '5. Volunteer sees available mission'
    );

    // 6. Simultaneous acceptance race condition test
    const [race1, race2] = await Promise.all([
      request(`/volunteer/tasks/${taskId}/accept`, 'PUT', null, vol1Token),
      request(`/volunteer/tasks/${taskId}/accept`, 'PUT', null, vol2Token),
    ]);
    const winnerToken = race1.status === 200 ? vol1Token : vol2Token;
    const loserToken = race1.status === 200 ? vol2Token : vol1Token;
    const oneWonOneLost =
      (race1.status === 200 && race2.status === 409) ||
      (race2.status === 200 && race1.status === 409);
    assert(oneWonOneLost, '6. Simultaneous claim: exactly one volunteer succeeds, other gets 409');

    // 7. Donor retrieves Pickup QR twice -> same token reused
    const qr1 = await request(`/volunteer/tasks/${taskId}/donor-qr`, 'GET', null, donorToken);
    const qr2 = await request(`/volunteer/tasks/${taskId}/donor-qr`, 'GET', null, donorToken);
    assert(
      qr1.status === 200 && qr1.body.token && qr1.body.token === qr2.body.token,
      '7. Donor Pickup QR is generated and reused without rotating on reopen'
    );
    const pickupToken = qr1.body.token;

    // 8. Wrong volunteer cannot verify Pickup QR
    const wrongVolScan = await request(
      '/qr/pickup/verify',
      'POST',
      { token: pickupToken, taskId },
      loserToken
    );
    assert(wrongVolScan.status === 403, '8. Unassigned volunteer rejected (403) on Pickup QR');

    // 9. Invalid QR rejected
    const badQrScan = await request(
      '/qr/pickup/verify',
      'POST',
      { token: 'invalid_token_123', taskId },
      winnerToken
    );
    assert(badQrScan.status === 400, '9. Invalid Pickup QR rejected (400)');

    // 10. Volunteer transitions: EN_ROUTE_TO_DONOR -> ARRIVED_AT_DONOR
    const enRouteRes = await request(`/volunteer/tasks/${taskId}/start-pickup-route`, 'PUT', null, winnerToken);
    const arrivedRes = await request(`/volunteer/tasks/${taskId}/arrive-donor`, 'PUT', null, winnerToken);
    assert(
      enRouteRes.status === 200 &&
        enRouteRes.body.task.status === 'EN_ROUTE_TO_DONOR' &&
        arrivedRes.status === 200 &&
        arrivedRes.body.task.status === 'ARRIVED_AT_DONOR',
      '10. Volunteer transitions EN_ROUTE_TO_DONOR -> ARRIVED_AT_DONOR'
    );

    // 11. NGO cannot verify Pickup QR on delivery endpoint
    const wrongPurposeScan = await request(
      '/qr/delivery/verify',
      'POST',
      { token: pickupToken, taskId },
      ngo1Token
    );
    assert(wrongPurposeScan.status === 400, '11. Pickup QR rejected on Delivery endpoint');

    // 12. Assigned volunteer scans & verifies Pickup QR -> auto-generates Delivery Pass
    const pickupVerify = await request(
      '/qr/pickup/verify',
      'POST',
      { token: pickupToken, taskId, donationId },
      winnerToken
    );
    assert(
      pickupVerify.status === 200 &&
        pickupVerify.body.task.status === 'PICKED_UP' &&
        pickupVerify.body.deliveryPass?.token &&
        pickupVerify.body.deliveryPass?.passId,
      '12. Pickup QR verified -> PICKED_UP & Delivery Pass auto-generated'
    );
    const deliveryToken = pickupVerify.body.deliveryPass.token;

    // 13. Reusing Pickup QR fails
    const replayPickup = await request(
      '/qr/pickup/verify',
      'POST',
      { token: pickupToken, taskId },
      winnerToken
    );
    assert(replayPickup.status === 409, '13. Reused Pickup QR rejected (409)');

    // 14. Reopening Delivery Pass returns SAME token
    const passReopen = await request(`/volunteer/tasks/${taskId}/delivery-qr`, 'GET', null, winnerToken);
    assert(
      passReopen.status === 200 && passReopen.body.token === deliveryToken,
      '14. Reopening Delivery Pass reuses the same valid token'
    );

    // 15. Volunteer sends live GPS location
    const locUpdate = await request(
      `/volunteer/tasks/${taskId}/location`,
      'POST',
      { latitude: 23.0258, longitude: 72.545, heading: 90, speed: 8.5 },
      winnerToken
    );
    assert(locUpdate.status === 200 && locUpdate.body.trackingActive === true, '15. Volunteer sends live GPS location');

    // 16. Authorized NGO sees volunteer location
    const ngo1Loc = await request(`/volunteer/tasks/${taskId}/location`, 'GET', null, ngo1Token);
    assert(
      ngo1Loc.status === 200 && ngo1Loc.body.location?.latitude === 23.0258,
      '16. Authorized NGO sees volunteer live location'
    );

    // 17. Unrelated NGO cannot see volunteer location
    const ngo2Loc = await request(`/volunteer/tasks/${taskId}/location`, 'GET', null, ngo2Token);
    assert(ngo2Loc.status === 403, '17. Unrelated NGO blocked (403) from volunteer location');

    // 18. Volunteer cannot manually mark delivered without QR verification
    const manualDeliver = await request(`/volunteer/tasks/${taskId}/deliver`, 'PUT', null, winnerToken);
    assert(manualDeliver.status === 403, '18. Volunteer blocked (403) from manual delivery completion');

    // 19. Unrelated NGO cannot verify Delivery Pass
    const wrongNgoDeliver = await request(
      '/qr/delivery/verify',
      'POST',
      { token: deliveryToken, taskId },
      ngo2Token
    );
    assert(wrongNgoDeliver.status === 403, '19. Unrelated NGO blocked (403) from verifying Delivery Pass');

    // 20. Assigned NGO verifies Delivery Pass -> DELIVERED & tracking stops
    const ngoDeliver = await request(
      '/qr/delivery/verify',
      'POST',
      { token: deliveryToken, taskId },
      ngo1Token
    );
    assert(
      ngoDeliver.status === 200 &&
        ngoDeliver.body.task.status === 'DELIVERED' &&
        ngoDeliver.body.task.trackingActive === false,
      '20. Assigned NGO verifies Delivery Pass -> DELIVERED & tracking stopped'
    );

    // 21. Reusing Delivery Pass fails
    const replayDelivery = await request(
      '/qr/delivery/verify',
      'POST',
      { token: deliveryToken, taskId },
      ngo1Token
    );
    assert(replayDelivery.status === 409, '21. Reused Delivery Pass rejected (409)');

    // 22. Location updates after DELIVERED are rejected
    const postDeliverLoc = await request(
      `/volunteer/tasks/${taskId}/location`,
      'POST',
      { latitude: 23.01, longitude: 72.56 },
      winnerToken
    );
    assert(postDeliverLoc.status === 400, '22. Location updates stopped/rejected after DELIVERED');

    // 23. Receipt, History, Stats & Notifications
    const [receiptRes, historyRes, statsRes, notifRes] = await Promise.all([
      request(`/volunteer/tasks/${taskId}/receipt`, 'GET', null, winnerToken),
      request('/volunteer/history', 'GET', null, winnerToken),
      request('/volunteer/stats', 'GET', null, winnerToken),
      request('/notifications', 'GET', null, winnerToken),
    ]);
    assert(
      receiptRes.status === 200 && receiptRes.body.receipt?.verification?.deliveryStatus === 'VERIFIED',
      '23a. Delivery receipt generated with verified status'
    );
    assert(
      historyRes.status === 200 && historyRes.body.history.some((h) => h._id === taskId),
      '23b. Completed mission appears in Delivery History'
    );
    assert(
      statsRes.status === 200 && statsRes.body.stats.totalCompleted >= 1 && statsRes.body.stats.peopleHelped >= 40,
      '23c. Volunteer impact stats updated from real DB'
    );
    assert(
      notifRes.status === 200 && notifRes.body.notifications.length >= 2,
      '23d. Volunteer notifications recorded'
    );

    console.log('\n======================================================');
    console.log(`WORKFLOW TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log('======================================================\n');
    process.exit(failed > 0 ? 1 : 0);
  } catch (err) {
    console.error('Workflow test exception:', err);
    process.exit(1);
  }
};

runWorkflowTests();
