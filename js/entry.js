// The bare public document starts with the maintenance gate. Hash routes (including
// the map, CDRRMO, and password-recovery routes) and query-bearing auth links stay on the
// application document so reloads and internal navigation never loop through the gate.
if (!location.hash && !location.search) location.replace("./maintenance.html");
