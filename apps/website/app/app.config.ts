import { version } from '../package.json';

export default defineAppConfig({
  version,
  ui: { colors: { primary: 'indigo', secondary: 'emerald', neutral: 'ink' } },
  theme: { radius: '0.25rem', fontFamily: "'IBM Plex Sans Variable', ui-sans-serif, system-ui, sans-serif" },
});
