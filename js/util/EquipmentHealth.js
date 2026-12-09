const operational = { severity: 'normal', color: '#4CAF50', icon: '✓' };
const critical = { severity: 'critical', color: '#F44336', icon: '!' };
const states = new Map([
  ['OPERATIONAL', operational],
  ['SERVICE_DUE', { severity: 'attention', color: '#FF9800', icon: '!' }],
  ['UNDER_REPAIR', { severity: 'normal', color: '#2196F3', icon: '…' }],
  ['FAULT', critical],
  ['OUT_OF_SERVICE', critical],
  ['RETIRED', { severity: 'normal', color: '#757575', icon: '✓' }]
]);

export function equipmentHealth(status) {
  return states.get(String(status || '').trim().toUpperCase()) ?? operational;
}
