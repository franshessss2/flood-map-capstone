// The bare public document starts with a short orientation page. Hash routes (including
// the map, CDRRMO, and password-recovery routes) and query-bearing auth links stay on the
// application document so reloads and internal navigation never loop through it.
if (!location.hash && !location.search) location.replace("./intro.html");
