package com.ppfm.practice

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DividerDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * A local-only Android implementation of the Map First report flow.
 * No network map provider, geocoder, GPS permission, report upload, or dispatch API is used.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            PpfmTheme {
                MapFirstReportApp()
            }
        }
    }
}

private val Forest = Color(0xFF071A14)
private val ForestRaised = Color(0xFF112D24)
private val ForestSoft = Color(0xFF193A2F)
private val Mint = Color(0xFF8BD9C6)
private val MutedMint = Color(0xFFB7D4C8)
private val Danger = Color(0xFFFFB092)
private val Line = Color(0xFF3C6858)
private val MapLand = Color(0xFF163A30)
private val MapBoundary = Color(0xFF72BCA9)
private val MapFill = Color(0x265FAE99)
private val MapSelected = Color(0xFFEEFFF7)

private val PpfmColors = darkColorScheme(
    primary = Mint,
    onPrimary = Color(0xFF06231B),
    secondary = Color(0xFFA6D5C4),
    background = Forest,
    onBackground = Color(0xFFF1FBF6),
    surface = ForestRaised,
    onSurface = Color(0xFFF1FBF6),
    surfaceVariant = ForestSoft,
    onSurfaceVariant = MutedMint,
    outline = Line,
    error = Danger,
    onError = Color(0xFF3B160D)
)

@Composable
private fun PpfmTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = PpfmColors, content = content)
}

private enum class AppLanguage { English, Filipino }

private fun text(language: AppLanguage, english: String, filipino: String): String =
    if (language == AppLanguage.Filipino) filipino else english

private enum class ReportStep(val number: Int) {
    Location(1), Depth(2), Details(3), Review(4)
}

private enum class FloodDepth(
    val english: String,
    val filipino: String,
    val meters: String,
    val waterLevel: Float,
    val color: Color
) {
    Ankle("Ankle-deep", "Hanggang bukong-bukong", "0.15 m", 0.18f, Color(0xFF72C6DC)),
    Knee("Knee-deep", "Hanggang tuhod", "0.45 m", 0.37f, Color(0xFF7FD0B4)),
    Waist("Waist-deep", "Hanggang baywang", "0.90 m", 0.57f, Color(0xFFD99764)),
    Chest("Chest-deep", "Hanggang dibdib", "1.20 m", 0.75f, Color(0xFFD36D7E));

    fun label(language: AppLanguage) = if (language == AppLanguage.Filipino) filipino else english
}

private const val OverviewPointDelta = 0.00035
private const val SelectedPointDelta = 0.000075

@Immutable
private data class GeoPoint(val latitude: Double, val longitude: Double)

/**
 * Keeps the canonical rings for local matching and separate light render rings for the canvas.
 * The full rings are never used for drawing every frame, which keeps entry-level phones responsive.
 */
@Immutable
private data class PolygonBoundary(
    val outer: List<GeoPoint>,
    val holes: List<List<GeoPoint>>,
    val overviewOuter: List<GeoPoint> = decimateRing(outer, OverviewPointDelta),
    val overviewHoles: List<List<GeoPoint>> = holes.map { decimateRing(it, OverviewPointDelta) },
    val selectedOuter: List<GeoPoint> = decimateRing(outer, SelectedPointDelta),
    val selectedHoles: List<List<GeoPoint>> = holes.map { decimateRing(it, SelectedPointDelta) }
)

@Immutable
private data class BarangayBoundary(
    val name: String,
    val polygons: List<PolygonBoundary>,
    val mapCentre: GeoPoint?
) {
    fun centre(): GeoPoint? = mapCentre

    fun locate(point: GeoPoint): PointLocation {
        for (polygon in polygons) {
            when (locateInRing(point, polygon.outer)) {
                PointLocation.Boundary -> return PointLocation.Boundary
                PointLocation.Outside -> continue
                PointLocation.Inside -> {
                    var insideHole = false
                    for (hole in polygon.holes) {
                        when (locateInRing(point, hole)) {
                            PointLocation.Boundary -> return PointLocation.Boundary
                            PointLocation.Inside -> insideHole = true
                            PointLocation.Outside -> Unit
                        }
                    }
                    if (!insideHole) return PointLocation.Inside
                }
            }
        }
        return PointLocation.Outside
    }
}

private enum class PointLocation { Inside, Boundary, Outside }

@Immutable
private data class BoundaryCollection(
    val items: List<BarangayBoundary> = emptyList(),
    val names: List<String> = emptyList()
)

@Immutable
private data class ReportDraft(
    val barangay: String = "",
    val depth: FloodDepth? = null,
    val pin: GeoPoint? = null,
    val landmark: String = "",
    val notes: String = "",
    val safetyAcknowledged: Boolean = false
)

private object BoundaryRepository {
    private const val BoundaryAsset = "puerto-princesa-barangays.geojson"

    suspend fun load(context: Context): List<BarangayBoundary> = withContext(Dispatchers.IO) {
        val source = context.assets.open(BoundaryAsset).bufferedReader().use { it.readText() }
        val features = JSONObject(source).getJSONArray("features")
        buildList {
            for (index in 0 until features.length()) {
                val feature = features.getJSONObject(index)
                val geometry = feature.optJSONObject("geometry") ?: continue
                val name = feature.optJSONObject("properties")?.optString("name")?.trim().orEmpty()
                if (name.isBlank()) continue
                val coordinates = geometry.optJSONArray("coordinates") ?: continue
                val polygonArrays = when (geometry.optString("type")) {
                    "Polygon" -> listOf(coordinates)
                    "MultiPolygon" -> List(coordinates.length()) { coordinates.getJSONArray(it) }
                    else -> emptyList()
                }
                val polygons = polygonArrays.mapNotNull(::parsePolygon)
                if (polygons.isNotEmpty()) add(BarangayBoundary(name, polygons, boundaryCentre(polygons)))
            }
        }.sortedBy { it.name }
    }

    private fun parsePolygon(rings: JSONArray): PolygonBoundary? {
        if (rings.length() == 0) return null
        val outer = parseRing(rings.getJSONArray(0))
        if (outer.size < 3) return null
        val holes = buildList {
            for (index in 1 until rings.length()) {
                val hole = parseRing(rings.getJSONArray(index))
                if (hole.size >= 3) add(hole)
            }
        }
        return PolygonBoundary(outer, holes)
    }

    private fun parseRing(ring: JSONArray): List<GeoPoint> = buildList {
        for (index in 0 until ring.length()) {
            val coordinate = ring.getJSONArray(index)
            add(GeoPoint(latitude = coordinate.getDouble(1), longitude = coordinate.getDouble(0)))
        }
    }
}

private fun boundaryCentre(polygons: List<PolygonBoundary>): GeoPoint? {
    var latitudeTotal = 0.0
    var longitudeTotal = 0.0
    var count = 0
    polygons.forEach { polygon ->
        polygon.outer.forEach { point ->
            latitudeTotal += point.latitude
            longitudeTotal += point.longitude
            count += 1
        }
    }
    return if (count == 0) null else GeoPoint(latitudeTotal / count, longitudeTotal / count)
}

/**
 * A distance-based render decimator. It runs once on Dispatchers.IO while the canonical
 * GeoJSON is parsed; hit-testing continues to use the untouched source rings above.
 */
private fun decimateRing(ring: List<GeoPoint>, minimumDelta: Double): List<GeoPoint> {
    if (ring.size <= 4) return ring
    val closed = ring.first() == ring.last()
    val source = if (closed) ring.dropLast(1) else ring
    if (source.size <= 3) return ring
    val minimumSquared = minimumDelta * minimumDelta
    val rendered = ArrayList<GeoPoint>(source.size.coerceAtMost(2_048))
    var last = source.first()
    rendered += last
    for (point in source.drop(1)) {
        val latitudeDelta = point.latitude - last.latitude
        val longitudeDelta = point.longitude - last.longitude
        if ((latitudeDelta * latitudeDelta) + (longitudeDelta * longitudeDelta) >= minimumSquared) {
            rendered += point
            last = point
        }
    }
    if (rendered.size < 3) return ring
    if (closed) rendered += rendered.first()
    return rendered
}

private fun locateInRing(point: GeoPoint, ring: List<GeoPoint>): PointLocation {
    if (ring.size < 3) return PointLocation.Outside
    var inside = false
    for (index in ring.indices) {
        val previous = ring[(index + ring.size - 1) % ring.size]
        val current = ring[index]
        if (pointOnSegment(point, previous, current)) return PointLocation.Boundary
        val crossesLatitude = (previous.latitude > point.latitude) != (current.latitude > point.latitude)
        val intersectionLongitude = previous.longitude +
            ((point.latitude - previous.latitude) * (current.longitude - previous.longitude) /
                (current.latitude - previous.latitude))
        if (crossesLatitude && point.longitude < intersectionLongitude) inside = !inside
    }
    return if (inside) PointLocation.Inside else PointLocation.Outside
}

private fun pointOnSegment(point: GeoPoint, first: GeoPoint, second: GeoPoint): Boolean {
    val cross = (point.longitude - first.longitude) * (second.latitude - first.latitude) -
        (point.latitude - first.latitude) * (second.longitude - first.longitude)
    if (abs(cross) > 0.0000000001) return false
    return point.longitude in min(first.longitude, second.longitude)..max(first.longitude, second.longitude) &&
        point.latitude in min(first.latitude, second.latitude)..max(first.latitude, second.latitude)
}

private fun uniqueBoundaryAt(point: GeoPoint, boundaries: List<BarangayBoundary>): BarangayBoundary? {
    val matches = mutableListOf<BarangayBoundary>()
    for (boundary in boundaries) {
        when (boundary.locate(point)) {
            PointLocation.Boundary -> return null // A shared edge must remain a manual choice.
            PointLocation.Inside -> matches += boundary
            PointLocation.Outside -> Unit
        }
    }
    return matches.singleOrNull()
}

private val CityCentre = GeoPoint(9.7392, 118.7353)
private const val CitySouth = 9.48
private const val CityNorth = 10.32
private const val CityWest = 118.40
private const val CityEast = 119.17

@Immutable
private data class MapViewport(val centre: GeoPoint = CityCentre, val zoom: Float = 1f) {
    private fun spans(size: Size): Pair<Double, Double> {
        val aspect = (size.width / max(1f, size.height)).toDouble()
        val longitudeSpan = max(CityEast - CityWest, (CityNorth - CitySouth) * aspect) / zoom
        return longitudeSpan to longitudeSpan / aspect
    }

    fun project(point: GeoPoint, size: Size): Offset {
        val (longitudeSpan, latitudeSpan) = spans(size)
        val left = centre.longitude - longitudeSpan / 2
        val top = centre.latitude + latitudeSpan / 2
        return Offset(
            x = (((point.longitude - left) / longitudeSpan) * size.width).toFloat(),
            y = (((top - point.latitude) / latitudeSpan) * size.height).toFloat()
        )
    }

    fun unproject(offset: Offset, size: Size): GeoPoint {
        val (longitudeSpan, latitudeSpan) = spans(size)
        val left = centre.longitude - longitudeSpan / 2
        val top = centre.latitude + latitudeSpan / 2
        return GeoPoint(
            latitude = top - ((offset.y / size.height) * latitudeSpan),
            longitude = left + ((offset.x / size.width) * longitudeSpan)
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MapFirstReportApp() {
    val context = LocalContext.current
    var language by remember { mutableStateOf(AppLanguage.English) }
    var boundaryCollection by remember { mutableStateOf(BoundaryCollection()) }
    var boundaryError by remember { mutableStateOf<String?>(null) }
    var draft by remember { mutableStateOf(ReportDraft()) }
    var step by remember { mutableStateOf(ReportStep.Location) }
    var status by remember { mutableStateOf("") }
    var savedReceipt by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        runCatching { BoundaryRepository.load(context) }
            .onSuccess {
                boundaryCollection = BoundaryCollection(items = it, names = it.map(BarangayBoundary::name))
                status = text(
                    language,
                    "Local barangay boundaries are ready. Tap a broad area to place an optional approximate pin.",
                    "Handa na ang lokal na barangay boundaries. I-tap ang malawak na lugar upang maglagay ng opsyonal na tinatayang pin."
                )
            }
            .onFailure {
                boundaryError = text(
                    language,
                    "The local boundary file could not load. You can still choose a barangay manually.",
                    "Hindi ma-load ang lokal na boundary file. Maaari ka pa ring pumili ng barangay nang manu-mano."
                )
            }
    }

    fun placePin(point: GeoPoint) {
        val match = uniqueBoundaryAt(point, boundaryCollection.items)
        draft = draft.copy(pin = point, barangay = match?.name ?: draft.barangay)
        status = if (match != null) {
            text(
                language,
                "Approximate pin placed and ${match.name} was selected from the local boundary. You can still change it.",
                "Nailagay ang tinatayang pin at napili ang ${match.name} mula sa lokal na hangganan. Maaari mo pa rin itong baguhin."
            )
        } else {
            text(
                language,
                "Approximate pin placed. Choose the barangay manually when the boundary match is shared or outside the city.",
                "Nailagay ang tinatayang pin. Pumili nang manu-mano ng barangay kung shared o nasa labas ng lungsod ang tugma."
            )
        }
    }

    Scaffold(
        topBar = {
            CenterAlignedTopAppBar(
                title = {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("Puerto Princesa Flood Map", fontSize = 16.sp, fontWeight = FontWeight.Bold)
                        Text(
                            text(language, "Map First · practice report", "Map First · practice report"),
                            fontSize = 11.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                actions = {
                    TextButton(onClick = {
                        language = if (language == AppLanguage.English) AppLanguage.Filipino else AppLanguage.English
                    }) {
                        Text(if (language == AppLanguage.English) "EN / FIL" else "FIL / EN")
                    }
                },
                colors = TopAppBarDefaults.centerAlignedTopAppBarColors(containerColor = ForestRaised)
            )
        },
        containerColor = Forest
    ) { contentPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(contentPadding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            PracticeBoundary(language)
            if (boundaryError != null) ErrorBoundaryCard(boundaryError.orEmpty())

            BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                val wideLayout = maxWidth >= 760.dp
                val mapPanel: @Composable (Modifier) -> Unit = { modifier ->
                    MapPanel(
                        modifier = modifier,
                        language = language,
                        boundaryCollection = boundaryCollection,
                        selectedBarangay = draft.barangay,
                        pin = draft.pin,
                        status = status,
                        onPlacePin = ::placePin,
                        onClearPin = {
                            draft = draft.copy(pin = null)
                            status = text(language, "Approximate pin cleared. It remains optional.", "Inalis ang tinatayang pin. Opsyonal pa rin ito.")
                        }
                    )
                }
                val formPanel: @Composable (Modifier) -> Unit = { modifier ->
                    ReportPanel(
                        modifier = modifier,
                        language = language,
                        step = step,
                        draft = draft,
                        barangays = boundaryCollection.names,
                        savedReceipt = savedReceipt,
                        onBarangayChange = { name ->
                            draft = draft.copy(barangay = name)
                            status = text(language, "Map centred on $name. The pin remains optional.", "Nakagitna ang mapa sa $name. Opsyonal pa rin ang pin.")
                        },
                        onDepthChange = { draft = draft.copy(depth = it) },
                        onLandmarkChange = { draft = draft.copy(landmark = it.take(100)) },
                        onNotesChange = { draft = draft.copy(notes = it.take(500)) },
                        onSafetyChange = { draft = draft.copy(safetyAcknowledged = it) },
                        onBack = { step = ReportStep.entries[max(0, step.ordinal - 1)] },
                        onContinue = {
                            when (step) {
                                ReportStep.Location -> {
                                    if (draft.barangay.isBlank()) {
                                        status = text(language, "Choose a barangay to continue.", "Pumili ng barangay upang magpatuloy.")
                                    } else step = ReportStep.Depth
                                }
                                ReportStep.Depth -> {
                                    if (draft.depth == null) {
                                        status = text(language, "Choose a reported depth to continue.", "Pumili ng iniulat na lalim upang magpatuloy.")
                                    } else step = ReportStep.Details
                                }
                                ReportStep.Details -> step = ReportStep.Review
                                ReportStep.Review -> {
                                    if (!draft.safetyAcknowledged) {
                                        status = text(language, "Confirm that you are safe before saving.", "Kumpirmahing ligtas ka bago mag-save.")
                                    } else {
                                        savedReceipt = saveLocalPracticeReport(context, draft)
                                        status = text(language, "Practice report saved on this device only.", "Na-save ang practice report sa device na ito lamang.")
                                    }
                                }
                            }
                        },
                        onStartAnother = {
                            draft = ReportDraft()
                            step = ReportStep.Location
                            savedReceipt = null
                            status = text(language, "Ready for another local practice report.", "Handa para sa isa pang lokal na practice report.")
                        }
                    )
                }

                if (wideLayout) {
                    Row(horizontalArrangement = Arrangement.spacedBy(14.dp), modifier = Modifier.fillMaxWidth()) {
                        mapPanel(Modifier.weight(1.12f))
                        formPanel(Modifier.weight(.88f))
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        mapPanel(Modifier.fillMaxWidth())
                        formPanel(Modifier.fillMaxWidth())
                    }
                }
            }

            SafetyFooter(language)
        }
    }
}

@Composable
private fun PracticeBoundary(language: AppLanguage) {
    OutlinedCard(border = BorderStroke(1.dp, Line)) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text(language, "PRACTICE REPORT ONLY", "PRACTICE REPORT LAMANG"),
                color = Mint,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold
            )
            Text(
                text(
                    language,
                    "Nothing in this app requests dispatch or publishes a report.",
                    "Walang humihiling ng dispatch o nagpa-publish ng ulat sa app na ito."
                ),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 13.sp
            )
        }
    }
}

@Composable
private fun ErrorBoundaryCard(message: String) {
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF4A2A20))) {
        Text(message, modifier = Modifier.padding(12.dp), color = Danger, fontSize = 13.sp)
    }
}

@Composable
private fun MapPanel(
    modifier: Modifier,
    language: AppLanguage,
    boundaryCollection: BoundaryCollection,
    selectedBarangay: String,
    pin: GeoPoint?,
    status: String,
    onPlacePin: (GeoPoint) -> Unit,
    onClearPin: () -> Unit
) {
    val boundaries = boundaryCollection.items
    Card(modifier = modifier, colors = CardDefaults.cardColors(containerColor = ForestRaised)) {
        Column {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                AssistChip(
                    onClick = {},
                    label = { Text(text(language, "OPTIONAL LOCATION CONTEXT", "OPSYONAL NA KONTEKSTO NG LUGAR"), fontSize = 10.sp) }
                )
                Text(
                    text(language, "Place an approximate pin only if it helps.", "Maglagay lamang ng tinatayang pin kung makakatulong ito."),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text(
                        language,
                        "This map uses sourced local barangay boundaries only. It is not a live hazard layer, street-address lookup, routing tool, or responder location service.",
                        "Gumagamit lamang ang map na ito ng sourced local barangay boundaries. Hindi ito live hazard layer, street-address lookup, routing tool, o responder location service."
                    ),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    fontSize = 12.sp,
                    lineHeight = 17.sp
                )
            }
            LocalBoundaryMap(
                boundaryCollection = boundaryCollection,
                selectedBarangay = selectedBarangay,
                pin = pin,
                onPlacePin = onPlacePin
            )
            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (pin != null) {
                        OutlinedButton(onClick = onClearPin, modifier = Modifier.weight(1f)) {
                            Text(text(language, "Clear pin", "Alisin ang pin"))
                        }
                    }
                    FilledTonalButton(
                        onClick = { onPlacePin(CityCentre) },
                        modifier = Modifier.weight(1f),
                        enabled = boundaries.isNotEmpty()
                    ) {
                        Text(text(language, "Pin at map centre", "Pin sa gitna ng mapa"), textAlign = TextAlign.Center)
                    }
                }
                if (status.isNotBlank()) {
                    Text(
                        status,
                        modifier = Modifier.semantics { contentDescription = status },
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontSize = 12.sp,
                        lineHeight = 16.sp
                    )
                }
                HorizontalDivider(color = Line)
                Text(
                    text(language, "Optional · approximate · device-local practice only", "Opsyonal · tinataya · device-local practice lamang"),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    fontSize = 10.sp
                )
                Text(
                    text(language, "Local barangay boundaries: NAMRIA and PSA via OCHA HDX", "Lokal na barangay boundaries: NAMRIA at PSA sa pamamagitan ng OCHA HDX"),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    fontSize = 10.sp
                )
            }
        }
    }
}

@Composable
private fun LocalBoundaryMap(
    boundaryCollection: BoundaryCollection,
    selectedBarangay: String,
    pin: GeoPoint?,
    onPlacePin: (GeoPoint) -> Unit
) {
    val boundaries = boundaryCollection.items
    var viewport by remember { mutableStateOf(MapViewport()) }
    LaunchedEffect(selectedBarangay, boundaryCollection) {
        boundaries.firstOrNull { it.name == selectedBarangay }?.centre()?.let { centre ->
            viewport = viewport.copy(centre = centre, zoom = max(viewport.zoom, 2.2f))
        }
    }
    Column {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(360.dp)
                .background(MapLand)
        ) {
            BoundaryCanvas(
                modifier = Modifier.fillMaxSize(),
                viewport = viewport,
                boundaryCollection = boundaryCollection,
                selectedBarangay = selectedBarangay,
                pin = pin,
                onPlacePin = onPlacePin
            )
            Row(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(10.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                MapControl("+") { viewport = viewport.copy(zoom = min(8f, viewport.zoom * 1.4f)) }
                MapControl("−") { viewport = viewport.copy(zoom = max(1f, viewport.zoom / 1.4f)) }
                MapControl("↺") { viewport = MapViewport() }
            }
            if (boundaries.isEmpty()) {
                Text(
                    "Loading local barangay boundaries…",
                    modifier = Modifier.align(Alignment.Center),
                    color = MutedMint,
                    fontSize = 13.sp
                )
            }
        }
    }
}

@Composable
private fun MapControl(label: String, onClick: () -> Unit) {
    Surface(
        modifier = Modifier
            .size(44.dp)
            .clip(MaterialTheme.shapes.small)
            .clickable(onClick = onClick),
        color = ForestRaised,
        contentColor = Mint,
        tonalElevation = 3.dp
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(label, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun BoundaryCanvas(
    modifier: Modifier,
    viewport: MapViewport,
    boundaryCollection: BoundaryCollection,
    selectedBarangay: String,
    pin: GeoPoint?,
    onPlacePin: (GeoPoint) -> Unit
) {
    val boundaries = boundaryCollection.items
    Canvas(
        modifier = modifier
            .semantics {
                contentDescription = "Interactive local barangay boundary map of Puerto Princesa. Tap a broad area to place an optional approximate pin."
            }
            .pointerInput(viewport) {
                detectTapGestures { tap ->
                    onPlacePin(viewport.unproject(tap, Size(size.width.toFloat(), size.height.toFloat())))
                }
            }
    ) {
        drawRect(MapLand)
        drawMapGrid()
        boundaries.forEach { boundary ->
            drawBarangay(
                boundary = boundary,
                selected = boundary.name == selectedBarangay,
                viewport = viewport
            )
        }
        pin?.let { point ->
            val offset = viewport.project(point, size)
            drawCircle(color = Color.White, radius = 11.dp.toPx(), center = offset)
            drawCircle(color = Mint, radius = 7.dp.toPx(), center = offset)
        }
    }
}

private fun DrawScope.drawMapGrid() {
    val gridColor = Color(0x1839A78F)
    val spacing = 42.dp.toPx()
    var x = 0f
    while (x <= size.width) {
        drawLine(gridColor, Offset(x, 0f), Offset(x, size.height), strokeWidth = 1.dp.toPx())
        x += spacing
    }
    var y = 0f
    while (y <= size.height) {
        drawLine(gridColor, Offset(0f, y), Offset(size.width, y), strokeWidth = 1.dp.toPx())
        y += spacing
    }
}

private fun DrawScope.drawBarangay(boundary: BarangayBoundary, selected: Boolean, viewport: MapViewport) {
    boundary.polygons.forEach { polygon ->
        // Draw less dense geometry for the overview, then a sharper sourced boundary for selection.
        val outer = if (selected) polygon.selectedOuter else polygon.overviewOuter
        val holes = if (selected) polygon.selectedHoles else polygon.overviewHoles
        val path = Path().apply {
            fillType = PathFillType.EvenOdd
            addMapRing(outer, viewport, size)
            holes.forEach { hole -> addMapRing(hole, viewport, size) }
        }
        drawPath(path, color = if (selected) Color(0x4A8BD9C6) else MapFill)
        drawPath(
            path,
            color = if (selected) MapSelected else MapBoundary,
            style = Stroke(width = if (selected) 2.7.dp.toPx() else 1.15.dp.toPx())
        )
    }
}

private fun Path.addMapRing(ring: List<GeoPoint>, viewport: MapViewport, canvasSize: Size) {
    if (ring.isEmpty()) return
    ring.forEachIndexed { index, point ->
        val offset = viewport.project(point, canvasSize)
        if (index == 0) moveTo(offset.x, offset.y) else lineTo(offset.x, offset.y)
    }
    close()
}

@Composable
private fun ReportPanel(
    modifier: Modifier,
    language: AppLanguage,
    step: ReportStep,
    draft: ReportDraft,
    barangays: List<String>,
    savedReceipt: String?,
    onBarangayChange: (String) -> Unit,
    onDepthChange: (FloodDepth) -> Unit,
    onLandmarkChange: (String) -> Unit,
    onNotesChange: (String) -> Unit,
    onSafetyChange: (Boolean) -> Unit,
    onBack: () -> Unit,
    onContinue: () -> Unit,
    onStartAnother: () -> Unit
) {
    Card(modifier = modifier, colors = CardDefaults.cardColors(containerColor = ForestRaised)) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            if (savedReceipt != null) {
                SavedReceipt(language, savedReceipt, onStartAnother)
                return@Column
            }
            Text(
                text(language, "REPORT FLOW", "DALOY NG ULAT"),
                color = Mint,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold
            )
            Text(stepTitle(step, language), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            StepProgress(step, language)
            when (step) {
                ReportStep.Location -> LocationStep(language, draft, barangays, onBarangayChange)
                ReportStep.Depth -> DepthStep(language, draft.depth, onDepthChange)
                ReportStep.Details -> DetailsStep(language, draft, onLandmarkChange, onNotesChange)
                ReportStep.Review -> ReviewStep(language, draft, onSafetyChange)
            }
            HorizontalDivider(color = Line)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                if (step != ReportStep.Location) {
                    OutlinedButton(onClick = onBack, modifier = Modifier.weight(1f)) {
                        Text(text(language, "Back", "Bumalik"))
                    }
                }
                Button(
                    onClick = onContinue,
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(containerColor = Mint, contentColor = Forest)
                ) {
                    Text(
                        when (step) {
                            ReportStep.Review -> text(language, "Save practice report", "I-save ang practice report")
                            else -> text(language, "Continue", "Magpatuloy")
                        },
                        textAlign = TextAlign.Center
                    )
                }
            }
        }
    }
}

private fun stepTitle(step: ReportStep, language: AppLanguage): String = when (step) {
    ReportStep.Location -> text(language, "Where did you see the flooding?", "Saan mo nakita ang baha?")
    ReportStep.Depth -> text(language, "How deep did the water look?", "Gaano kalalim ang tubig sa tingin mo?")
    ReportStep.Details -> text(language, "Add only safe, useful context.", "Magdagdag lamang ng ligtas at kapaki-pakinabang na konteksto.")
    ReportStep.Review -> text(language, "Review before saving.", "Suriin bago i-save.")
}

@Composable
private fun StepProgress(step: ReportStep, language: AppLanguage) {
    Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
        Text(
            text(language, "Step ${step.number} of 4", "Hakbang ${step.number} ng 4"),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 12.sp
        )
        Row(horizontalArrangement = Arrangement.spacedBy(5.dp), modifier = Modifier.fillMaxWidth()) {
            ReportStep.entries.forEach { item ->
                val color = when {
                    item.ordinal < step.ordinal -> Color(0xFF72B99E)
                    item == step -> Mint
                    else -> Line
                }
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(7.dp)
                        .clip(MaterialTheme.shapes.extraSmall)
                        .background(color)
                )
            }
        }
    }
}

@Composable
private fun LocationStep(
    language: AppLanguage,
    draft: ReportDraft,
    barangays: List<String>,
    onBarangayChange: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(
            text(
                language,
                "Start with the sourced local barangay map beside this form, or choose a barangay manually. The pin is optional and approximate.",
                "Magsimula sa sourced local barangay map sa tabi ng form, o pumili ng barangay nang manu-mano. Opsyonal at tinatayang pin lamang ito."
            ),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 13.sp,
            lineHeight = 18.sp
        )
        BarangayPicker(language, draft.barangay, barangays, onBarangayChange)
        OutlinedCard {
            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(text(language, "Approximate pin · optional", "Tinatayang pin · opsyonal"), fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Text(
                    text(
                        language,
                        "A clear local-boundary match fills the barangay. You can always change it manually.",
                        "Pinupunan ng malinaw na local-boundary match ang barangay. Maaari mo pa rin itong baguhin nang manu-mano."
                    ),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    fontSize = 12.sp
                )
            }
        }
    }
}

@Composable
private fun BarangayPicker(
    language: AppLanguage,
    selected: String,
    barangays: List<String>,
    onSelected: (String) -> Unit
) {
    var expanded by remember { mutableStateOf(false) }
    Box {
        OutlinedButton(
            onClick = { expanded = true },
            enabled = barangays.isNotEmpty(),
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Text(text(language, "Barangay *", "Barangay *"), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(
                    selected.ifBlank { text(language, "Choose a barangay", "Pumili ng barangay") },
                    fontSize = 15.sp,
                    fontWeight = if (selected.isBlank()) FontWeight.Normal else FontWeight.SemiBold
                )
            }
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }, modifier = Modifier.heightIn(max = 360.dp)) {
            barangays.sorted().forEach { barangay ->
                DropdownMenuItem(
                    text = { Text(barangay) },
                    onClick = { onSelected(barangay); expanded = false }
                )
            }
        }
    }
}

@Composable
private fun DepthStep(language: AppLanguage, selected: FloodDepth?, onSelected: (FloodDepth) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(
            text(
                language,
                "Estimate from a safe vantage point. The body references are a safe approximation only, not an exact measurement.",
                "Tantiyahin mula sa ligtas na posisyon. Ang paghahambing sa katawan ay ligtas na pagtatantya lamang, hindi eksaktong sukat."
            ),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 13.sp,
            lineHeight = 18.sp
        )
        FloodDepth.entries.chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(9.dp), modifier = Modifier.fillMaxWidth()) {
                row.forEach { depth ->
                    DepthCard(depth, depth == selected, language, { onSelected(depth) }, Modifier.weight(1f))
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun DepthCard(
    depth: FloodDepth,
    selected: Boolean,
    language: AppLanguage,
    onClick: () -> Unit,
    modifier: Modifier
) {
    Card(
        modifier = modifier
            .heightIn(min = 176.dp)
            .selectable(selected = selected, role = Role.RadioButton, onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = if (selected) Color(0xFF1D4A3D) else Forest),
        border = BorderStroke(if (selected) 2.dp else 1.dp, if (selected) depth.color else Line)
    ) {
        Column(Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(depth.label(language), fontWeight = FontWeight.Bold, fontSize = 13.sp)
            BodyWaterReference(depth, Modifier.fillMaxWidth().height(78.dp))
            Text(depth.meters, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
        }
    }
}

@Composable
private fun BodyWaterReference(depth: FloodDepth, modifier: Modifier) {
    Canvas(modifier = modifier.semantics { contentDescription = "Water at ${depth.english}" }) {
        val centre = Offset(size.width / 2, size.height / 2)
        val body = Color(0x8896B5AA)
        val waterTop = size.height * (1f - depth.waterLevel)
        drawCircle(body, radius = size.width * .095f, center = Offset(centre.x, size.height * .16f))
        drawRoundRect(body, topLeft = Offset(centre.x - size.width * .13f, size.height * .28f), size = Size(size.width * .26f, size.height * .52f), cornerRadius = androidx.compose.ui.geometry.CornerRadius(18f, 18f))
        drawLine(body, Offset(centre.x - size.width * .13f, size.height * .35f), Offset(centre.x - size.width * .28f, size.height * .55f), strokeWidth = size.width * .06f)
        drawLine(body, Offset(centre.x + size.width * .13f, size.height * .35f), Offset(centre.x + size.width * .28f, size.height * .55f), strokeWidth = size.width * .06f)
        drawRect(depth.color.copy(alpha = .88f), topLeft = Offset(0f, waterTop), size = Size(size.width, size.height - waterTop))
        drawWave(depth.color, waterTop)
    }
}

private fun DrawScope.drawWave(color: Color, y: Float) {
    val step = size.width / 6f
    var x = 0f
    while (x < size.width) {
        drawLine(color.copy(alpha = .85f), Offset(x, y), Offset(min(size.width, x + step / 2), y - 3.dp.toPx()), strokeWidth = 2.dp.toPx())
        drawLine(color.copy(alpha = .85f), Offset(min(size.width, x + step / 2), y - 3.dp.toPx()), Offset(min(size.width, x + step), y), strokeWidth = 2.dp.toPx())
        x += step
    }
}

@Composable
private fun DetailsStep(
    language: AppLanguage,
    draft: ReportDraft,
    onLandmarkChange: (String) -> Unit,
    onNotesChange: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(
            text(
                language,
                "Only include safe, public context. Leave out home addresses, names, faces, plates, and rescue requests.",
                "Isama lamang ang ligtas at pampublikong konteksto. Huwag ilagay ang address ng bahay, pangalan, mukha, plaka, at rescue request."
            ),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 13.sp,
            lineHeight = 18.sp
        )
        OutlinedTextField(
            value = draft.landmark,
            onValueChange = onLandmarkChange,
            modifier = Modifier.fillMaxWidth(),
            label = { Text(text(language, "Nearby public landmark (optional)", "Malapit na pampublikong palatandaan (opsyonal)")) },
            supportingText = { Text(text(language, "Example: near the barangay hall", "Halimbawa: malapit sa barangay hall")) },
            singleLine = true
        )
        OutlinedTextField(
            value = draft.notes,
            onValueChange = onNotesChange,
            modifier = Modifier.fillMaxWidth().heightIn(min = 132.dp),
            label = { Text(text(language, "What did you safely observe? (optional)", "Ano ang ligtas mong nakita? (opsyonal)")) },
            supportingText = { Text("${draft.notes.length}/500") },
            minLines = 4
        )
    }
}

@Composable
private fun ReviewStep(language: AppLanguage, draft: ReportDraft, onSafetyChange: (Boolean) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(
            text(
                language,
                "This saves a practice record on this device only. It is not official verification or a rescue request.",
                "Magse-save ito ng practice record sa device na ito lamang. Hindi ito opisyal na verification o rescue request."
            ),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 13.sp,
            lineHeight = 18.sp
        )
        ReviewRow(text(language, "Barangay", "Barangay"), draft.barangay.ifBlank { text(language, "Not selected", "Hindi napili") })
        ReviewRow(text(language, "Reported depth", "Iniulat na lalim"), draft.depth?.let { "${it.label(language)} · ${it.meters}" } ?: text(language, "Not selected", "Hindi napili"))
        ReviewRow(text(language, "Pin", "Pin"), if (draft.pin == null) text(language, "No pin placed", "Walang pin") else text(language, "Approximate pin placed", "May tinatayang pin"))
        ReviewRow(text(language, "Landmark", "Palatandaan"), draft.landmark.ifBlank { text(language, "Not provided", "Walang ibinigay") })
        Row(verticalAlignment = Alignment.Top, modifier = Modifier.fillMaxWidth().clickable { onSafetyChange(!draft.safetyAcknowledged) }) {
            Checkbox(checked = draft.safetyAcknowledged, onCheckedChange = onSafetyChange)
            Text(
                text(
                    language,
                    "I am safe, and I understand this practice report does not request emergency response.",
                    "Ligtas ako, at nauunawaan kong ang practice report na ito ay hindi humihiling ng emergency response."
                ),
                modifier = Modifier.padding(top = 12.dp),
                fontSize = 13.sp,
                lineHeight = 18.sp
            )
        }
    }
}

@Composable
private fun ReviewRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
        Text(value, modifier = Modifier.widthIn(max = 190.dp), textAlign = TextAlign.End, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun SavedReceipt(language: AppLanguage, receipt: String, onStartAnother: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxWidth()) {
        Text(text(language, "Practice report saved", "Na-save ang practice report"), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        Text(
            text(
                language,
                "Saved only on this device. Nothing was sent to responders or an official service.",
                "Na-save lamang sa device na ito. Walang ipinadala sa responders o opisyal na serbisyo."
            ),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
            fontSize = 13.sp
        )
        OutlinedCard {
            Column(Modifier.padding(12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(text(language, "Local practice receipt", "Lokal na practice receipt"), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
                Text(receipt, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            }
        }
        Button(onClick = onStartAnother, colors = ButtonDefaults.buttonColors(containerColor = Mint, contentColor = Forest)) {
            Text(text(language, "File another practice report", "Maghain ng isa pang practice report"))
        }
    }
}

@Composable
private fun SafetyFooter(language: AppLanguage) {
    val context = LocalContext.current
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF482C20))) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Text(text(language, "Immediate danger?", "Agarang panganib?"), color = Color.White, fontWeight = FontWeight.Bold)
            Text(
                text(
                    language,
                    "Call 911 nationwide. This app cannot dispatch help or replace official warnings.",
                    "Tumawag sa 911 sa buong bansa. Hindi nakakapagpadala ng tulong at hindi pamalit sa opisyal na babala ang app na ito."
                ),
                color = Color(0xFFFFDDCF),
                fontSize = 13.sp
            )
            OutlinedButton(onClick = {
                context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:911")))
            }) {
                Text(text(language, "Call 911", "Tumawag sa 911"))
            }
        }
    }
}

private fun saveLocalPracticeReport(context: Context, draft: ReportDraft): String {
    val receipt = "PPFM-P-${System.currentTimeMillis().toString().takeLast(8)}"
    val record = JSONObject().apply {
        put("receipt", receipt)
        put("barangay", draft.barangay)
        put("depth", draft.depth?.name)
        put("landmark", draft.landmark)
        put("notes", draft.notes)
        put("pinLat", draft.pin?.latitude)
        put("pinLng", draft.pin?.longitude)
        put("savedAt", System.currentTimeMillis())
        put("practiceOnly", true)
    }
    context.getSharedPreferences("ppfm_practice", Context.MODE_PRIVATE)
        .edit()
        .putString("last_practice_report", record.toString())
        .apply()
    return receipt
}
