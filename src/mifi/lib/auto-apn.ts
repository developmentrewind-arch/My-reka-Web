import { api } from './api';
import type { Apn, ApnInfo } from './types';

export interface CarrierApnProfile {
  mcc: string;
  mnc: string;
  carrier: string;
  country: string;
  apnname: string;
  apn: string;
  pdptype: 'IP' | 'IPV6' | 'IPV4V6';
  auth: '0' | '1' | '2' | '3';
  username?: string;
  passw?: string;
  notes: string;
}

/**
 * Curated global & regional carrier APN profiles keyed by MCC/MNC for M6 Auto-APN matching.
 */
export const CARRIER_APN_CATALOG: CarrierApnProfile[] = [
  // Sri Lanka (413)
  {
    mcc: '413',
    mnc: '02',
    carrier: 'Dialog Axiata 4G',
    country: 'LK',
    apnname: 'Dialog 4G Broadband',
    apn: 'dialogbb',
    pdptype: 'IPV4V6',
    auth: '0',
    notes: 'Primary Dialog 4G LTE & Home/MiFi broadband APN (replaces legacy ppwap).',
  },
  {
    mcc: '413',
    mnc: '01',
    carrier: 'SLTMobitel',
    country: 'LK',
    apnname: 'Mobitel 4G LTE',
    apn: 'mobitel',
    pdptype: 'IPV4V6',
    auth: '0',
    notes: 'Standard SLTMobitel 4G/3G packet data APN.',
  },
  {
    mcc: '413',
    mnc: '08',
    carrier: 'Hutch Sri Lanka',
    country: 'LK',
    apnname: 'Hutch 4G',
    apn: 'htwap',
    pdptype: 'IP',
    auth: '0',
    notes: 'Hutch 4G/3G internet APN.',
  },
  {
    mcc: '413',
    mnc: '05',
    carrier: 'Airtel Lanka',
    country: 'LK',
    apnname: 'Airtel Live',
    apn: 'airtellive',
    pdptype: 'IP',
    auth: '0',
    notes: 'Airtel Sri Lanka mobile broadband APN.',
  },
  // United States (310/311)
  {
    mcc: '310',
    mnc: '410',
    carrier: 'AT&T Mobility',
    country: 'US',
    apnname: 'AT&T Enhanced LTE',
    apn: 'nxtgenphone',
    pdptype: 'IPV4V6',
    auth: '0',
    notes: 'Recommended AT&T LTE/4G data APN (broadband also supported for data-only SIMs).',
  },
  {
    mcc: '310',
    mnc: '260',
    carrier: 'T-Mobile US',
    country: 'US',
    apnname: 'T-Mobile Fast',
    apn: 'fast.t-mobile.com',
    pdptype: 'IPV4V6',
    auth: '0',
    notes: 'T-Mobile 4G LTE high-speed IPv4/IPv6 APN.',
  },
  {
    mcc: '311',
    mnc: '480',
    carrier: 'Verizon Wireless',
    country: 'US',
    apnname: 'Verizon Internet',
    apn: 'vzwinternet',
    pdptype: 'IPV4V6',
    auth: '0',
    notes: 'Verizon LTE broadband APN.',
  },
  // United Kingdom (234)
  {
    mcc: '234',
    mnc: '15',
    carrier: 'Vodafone UK',
    country: 'UK',
    apnname: 'Vodafone UK 4G',
    apn: 'pp.vodafone.co.uk',
    pdptype: 'IPV4V6',
    auth: '1',
    username: 'wap',
    passw: 'wap',
    notes: 'Vodafone UK pay-as-you-go & contract 4G APN.',
  },
  {
    mcc: '234',
    mnc: '30',
    carrier: 'EE UK',
    country: 'UK',
    apnname: 'EE Everywhere',
    apn: 'everywhere',
    pdptype: 'IPV4V6',
    auth: '1',
    username: 'eesecure',
    passw: 'secure',
    notes: 'EE UK 4G LTE data APN.',
  },
  {
    mcc: '234',
    mnc: '10',
    carrier: 'O2 UK',
    country: 'UK',
    apnname: 'O2 Mobile Web',
    apn: 'mobile.o2.co.uk',
    pdptype: 'IP',
    auth: '1',
    username: 'o2web',
    passw: 'password',
    notes: 'O2 UK standard mobile broadband APN.',
  },
  // India (404/405)
  {
    mcc: '405',
    mnc: '854',
    carrier: 'Jio 4G',
    country: 'IN',
    apnname: 'JioNet',
    apn: 'jionet',
    pdptype: 'IPV4V6',
    auth: '0',
    notes: 'Reliance Jio 4G LTE data APN.',
  },
  {
    mcc: '404',
    mnc: '45',
    carrier: 'Airtel India',
    country: 'IN',
    apnname: 'Airtel GPRS',
    apn: 'airtelgprs.com',
    pdptype: 'IPV4V6',
    auth: '0',
    notes: 'Bharti Airtel India 4G LTE APN.',
  },
  // Singapore / Australia / Germany / Japan
  {
    mcc: '525',
    mnc: '01',
    carrier: 'Singtel',
    country: 'SG',
    apnname: 'Singtel e-ideas',
    apn: 'e-ideas',
    pdptype: 'IPV4V6',
    auth: '0',
    notes: 'Singtel 4G postpaid & data SIM APN.',
  },
  {
    mcc: '505',
    mnc: '01',
    carrier: 'Telstra',
    country: 'AU',
    apnname: 'Telstra Internet',
    apn: 'telstra.internet',
    pdptype: 'IPV4V6',
    auth: '0',
    notes: 'Telstra 4G/LTE mobile broadband APN.',
  },
  {
    mcc: '262',
    mnc: '01',
    carrier: 'Telekom DE',
    country: 'DE',
    apnname: 'Telekom Internet',
    apn: 'internet.telekom',
    pdptype: 'IPV4V6',
    auth: '1',
    username: 'telekom',
    passw: 'tm',
    notes: 'Deutsche Telekom 4G LTE APN.',
  },
];

export interface PlmnInfo {
  mcc: string;
  mnc: string;
  plmn: string;
  valid: boolean;
}

export function extractPlmn(imsi: string | null | undefined): PlmnInfo {
  const digits = (imsi ?? '').replace(/\D/g, '');
  if (digits.length < 5) {
    return { mcc: '', mnc: '', plmn: '', valid: false };
  }
  const mcc = digits.slice(0, 3);
  // North American MCCs (310-316) typically use 3-digit MNC
  const threeDigitMnc = Number(mcc) >= 310 && Number(mcc) <= 316;
  const mnc = threeDigitMnc ? digits.slice(3, 6) : digits.slice(3, 5);
  return { mcc, mnc, plmn: `${mcc}-${mnc}`, valid: true };
}

export function matchCatalogProfiles(imsi: string | null | undefined, carrier?: string): CarrierApnProfile[] {
  const plmn = extractPlmn(imsi);
  if (plmn.valid) {
    const exact = CARRIER_APN_CATALOG.filter(
      (p) => p.mcc === plmn.mcc && p.mnc === plmn.mnc
    );
    if (exact.length > 0) return exact;
    const sameMcc = CARRIER_APN_CATALOG.filter((p) => p.mcc === plmn.mcc);
    if (sameMcc.length > 0) return sameMcc;
  }
  if (carrier) {
    const q = carrier.toLowerCase();
    const byName = CARRIER_APN_CATALOG.filter((p) =>
      p.carrier.toLowerCase().includes(q) || q.includes(p.carrier.toLowerCase().split(' ')[0])
    );
    if (byName.length > 0) return byName;
  }
  return [];
}

export type ApnAuditStatus = 'optimal' | 'suboptimal' | 'mismatch' | 'missing';

export interface ApnAuditResult {
  status: ApnAuditStatus;
  plmn: PlmnInfo;
  activeApn: Apn | null;
  recommended: CarrierApnProfile | null;
  alreadyStoredOnRouter: Apn | null;
  summary: string;
  findings: string[];
}

export function analyzeApnHealth(
  imsi: string | null | undefined,
  carrier: string | undefined,
  apnInfo: ApnInfo
): ApnAuditResult {
  const plmn = extractPlmn(imsi);
  const list = apnInfo.apnlist ?? [];
  const activeApn = apnInfo.apncurrent >= 0 ? (list[apnInfo.apncurrent] ?? null) : null;
  const matches = matchCatalogProfiles(imsi, carrier);
  const recommended = matches[0] ?? null;

  const alreadyStoredOnRouter = recommended
    ? list.find((a) => a.apn.toLowerCase() === recommended.apn.toLowerCase()) ?? null
    : null;

  const findings: string[] = [];

  if (!activeApn) {
    return {
      status: 'missing',
      plmn,
      activeApn: null,
      recommended,
      alreadyStoredOnRouter,
      summary: 'No APN profile is currently selected on the modem.',
      findings: ['Select or provision a carrier APN to establish LTE packet data.'],
    };
  }

  let status: ApnAuditStatus = 'optimal';

  if (plmn.valid && activeApn.mmc && activeApn.mmc !== '-1' && activeApn.mmc !== '000') {
    if (activeApn.mmc !== plmn.mcc || activeApn.mnc !== plmn.mnc) {
      status = 'mismatch';
      findings.push(
        `Active APN PLMN (${activeApn.mmc}-${activeApn.mnc}) does not match SIM PLMN (${plmn.plmn}).`
      );
    }
  } else if (plmn.valid && (activeApn.mmc === '000' || activeApn.mmc === '-1')) {
    status = 'mismatch';
    findings.push(`Active APN uses generic PLMN (${activeApn.mmc}-${activeApn.mnc}) instead of SIM ${plmn.plmn}.`);
  }

  if (recommended && activeApn.apn.toLowerCase() !== recommended.apn.toLowerCase()) {
    if (status === 'optimal') status = 'suboptimal';
    findings.push(
      `Active APN "${activeApn.apn}" differs from recommended "${recommended.apn}" for ${recommended.carrier}.`
    );
  }

  if (recommended && activeApn.pdptype !== recommended.pdptype) {
    if (status === 'optimal') status = 'suboptimal';
    findings.push(
      `PDP type is ${activeApn.pdptype}; ${recommended.pdptype} is recommended for ${recommended.carrier}.`
    );
  }

  const summary =
    status === 'optimal'
      ? `Active APN "${activeApn.apn}" matches SIM PLMN ${plmn.plmn || 'profile'}.`
      : status === 'mismatch'
        ? 'Active APN does not match the inserted SIM operator.'
        : 'A better carrier APN profile is available for this SIM.';

  if (findings.length === 0) {
    findings.push('APN string, PLMN codes, and PDP bearer type are aligned.');
  }

  return {
    status,
    plmn,
    activeApn,
    recommended,
    alreadyStoredOnRouter,
    summary,
    findings,
  };
}

/**
 * Safely applies a recommended APN profile: reuses an existing router entry if present
 * (avoiding duplicate entries since HMIFI firmware cannot delete APNs), otherwise creates & activates it.
 */
export async function applyRecommendedApn(
  profile: CarrierApnProfile,
  currentApns: ApnInfo
): Promise<{ created: boolean; activated: Apn }> {
  const existing = (currentApns.apnlist ?? []).find(
    (a) => a.apn.toLowerCase() === profile.apn.toLowerCase() && a.pdptype === profile.pdptype
  );

  if (existing) {
    await api.useApn(existing);
    return { created: false, activated: existing };
  }

  const newApn: Apn = {
    id: '0',
    apnname: profile.apnname,
    apn: profile.apn,
    pdptype: profile.pdptype,
    mmc: profile.mcc,
    mnc: profile.mnc,
    auth: profile.auth,
    username: profile.username ?? '',
    passw: profile.passw ?? '',
    proxy: '',
    port: '',
  };

  await api.createApn(newApn);
  const refreshed = await api.apns();
  const createdEntry =
    (refreshed.apnlist ?? []).find((a) => a.apn.toLowerCase() === profile.apn.toLowerCase()) ??
    newApn;
  await api.useApn(createdEntry);
  return { created: true, activated: createdEntry };
}
