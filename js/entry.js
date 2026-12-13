// The bare public document is the walkthrough entry point. Hash routes (including the
// map, CDRRMO, and password-recovery routes) and query-bearing auth links stay on the
// application document so reloads and internal navigation never loop through the intro.
if (!location.hash && !location.search) location.replace("./intro.html");
