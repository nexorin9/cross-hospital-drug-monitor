import request from 'supertest';
import app from '../src/server';

describe('Server', () => {
  describe('GET /api/health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body.status).toBe('ok');
      expect(response.body.service).toBe('cross-hospital-drug-monitor');
      expect(response.body.timestamp).toBeDefined();
    });
  });

  describe('POST /api/prescription/check', () => {
    it('should return overlap result for valid request', async () => {
      const payload = {
        patient_id: 'P12345',
        current_drugs: [
          { drug_code: 'D001', drug_name: '立普妥', dosage: '20mg' }
        ],
        time_window_days: 30
      };

      const response = await request(app)
        .post('/api/prescription/check')
        .send(payload)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.requestId).toBeDefined();
      expect(response.body.data).toBeDefined();
      expect(response.body.data.overlapCount).toBeDefined();
      expect(response.body.data.overlapDrugs).toBeDefined();
      expect(response.body.data.suggestion).toBeDefined();
    });

    it('should return 400 for invalid payload', async () => {
      const payload = {
        patient_id: 'P12345'
      };

      const response = await request(app)
        .post('/api/prescription/check')
        .send(payload)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('PARSE_ERROR');
    });

    it('should return 400 when patient_id is missing', async () => {
      const payload = {
        current_drugs: [
          { drug_code: 'D001', drug_name: '立普妥', dosage: '20mg' }
        ]
      };

      const response = await request(app)
        .post('/api/prescription/check')
        .send(payload)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('PARSE_ERROR');
    });

    it('should return 400 when current_drugs is empty', async () => {
      const payload = {
        patient_id: 'P12345',
        current_drugs: []
      };

      const response = await request(app)
        .post('/api/prescription/check')
        .send(payload)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('PARSE_ERROR');
    });
  });
});