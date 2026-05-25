import * as fs from 'fs';
import * as path from 'path';
import { PrescriptionRequest } from '../data/parser';
import { OverlapResult } from '../engine/overlap_detector';

export interface AuditLogEntry {
  timestamp: string;
  patient_id_masked: string;
  overlap_count: number;
  doctor_decision: string;
  query_time_ms: number;
  error?: string;
}

const LOG_DIR = 'logs/audit';
const MAX_LOG_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

/**
 * Mask patient ID - only keep last 4 characters
 */
function maskPatientId(patientId: string): string {
  if (patientId.length <= 4) {
    return '*'.repeat(patientId.length);
  }
  return '*'.repeat(patientId.length - 4) + patientId.slice(-4);
}

/**
 * Check if log file should be rotated
 */
function shouldRotate(logFilePath: string): boolean {
  try {
    if (!fs.existsSync(logFilePath)) {
      return false;
    }
    const stats = fs.statSync(logFilePath);
    return stats.size >= MAX_LOG_SIZE_BYTES;
  } catch {
    return false;
  }
}

/**
 * Audit Logger for prescription query decisions
 * Provides audit trail for prescription reviews and internal audits
 */
export class AuditLogger {
  private logDir: string;

  constructor(logDir?: string) {
    this.logDir = logDir || LOG_DIR;
    // Create log directory if it doesn't exist (use instance's logDir)
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  /**
   * Log a prescription query and doctor decision
   */
  async logQuery(
    request: PrescriptionRequest,
    result: OverlapResult,
    doctorDecision: string
  ): Promise<void> {
    const entry: AuditLogEntry = {
      timestamp: new Date().toISOString(),
      patient_id_masked: maskPatientId(request.patient_id),
      overlap_count: result.overlap_drugs.length,
      doctor_decision: doctorDecision,
      query_time_ms: result.query_time_ms,
      error: result.error,
    };

    const logLine = JSON.stringify(entry) + '\n';
    const logFilePath = this.getLogFilePath();

    // Check for rotation
    if (shouldRotate(logFilePath)) {
      await this.rotateLog(logFilePath);
    }

    // Append to log file
    fs.appendFileSync(logFilePath, logLine, 'utf-8');
  }

  /**
   * Get log file path
   */
  private getLogFilePath(): string {
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    return path.join(this.logDir, `audit_${dateStr}.log`);
  }

  /**
   * Rotate log file - rename current with timestamp
   */
  private async rotateLog(currentPath: string): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15);
    const rotatedPath = currentPath.replace('.log', `_${timestamp}.log`);
    fs.renameSync(currentPath, rotatedPath);
  }

  /**
   * Read audit logs for a specific date range
   */
  readLogs(startDate?: string, endDate?: string): AuditLogEntry[] {
    const entries: AuditLogEntry[] = [];
    const files = fs.readdirSync(this.logDir).filter(f => f.startsWith('audit_') && f.endsWith('.log'));

    for (const file of files) {
      const fileDate = file.replace('audit_', '').replace('.log', '');
      if (startDate && fileDate < startDate.replace(/-/g, '')) continue;
      if (endDate && fileDate > endDate.replace(/-/g, '')) continue;

      const content = fs.readFileSync(path.join(this.logDir, file), 'utf-8');
      const lines = content.split('\n').filter(line => line.trim());
      for (const line of lines) {
        try {
          entries.push(JSON.parse(line));
        } catch {
          // Skip malformed lines
        }
      }
    }

    return entries.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }
}

// Export singleton for convenience
export const auditLogger = new AuditLogger();