// Filipino copy is a draft and needs review by a native speaker.
import { D } from "./config.js";
import { hasOwn } from "./dom.js";

export const FILIPINO = Object.freeze({
  "Export CSV": "I-export ang CSV",
  "Apply": "Ilapat",
  "From": "Mula",
  "To": "Hanggang",
  "More filters": "Iba pang filter",
  "Reviewers only. MFA required.": "Para sa mga tagasuri lamang. Kailangan ang MFA.",
  "Rain 24h (estimate)": "Ulan 24h (tantiya)",
  "Community flood reports": "Mga ulat ng baha sa komunidad",
  "Puerto Princesa · Palawan": "Puerto Princesa · Palawan",
  "How it works": "Paano ito gumagana",
  "Community flood reporting system. Not an emergency dispatch or official warning channel.": "Sistema ng pag-uulat ng baha mula sa komunidad. Hindi ito serbisyong pang-emergency dispatch o opisyal na babala.",
  "Main": "Pangunahing nabigasyon",
  "Map": "Mapa",
  "Report flood": "Mag-ulat ng baha",
  "Statistics": "Mga istatistika",
  "Advisories": "Mga abiso",
  "CDRRMO admin": "Admin ng CDRRMO",
  "Emergency information": "Impormasyong pang-emergency",
  "Dismiss emergency information": "Isara ang impormasyong pang-emergency",
  "Dismiss": "Isara",
  "Reports and advisories come from the live CDRRMO service, not this device.": "Ang mga ulat at abiso ay nagmumula sa live na serbisyo ng CDRRMO, hindi sa device na ito.",
  "You are offline. Reports already loaded stay on the map. New reports cannot be submitted until you reconnect.": "Wala kang koneksyon sa internet. Nananatili sa mapa ang mga ulat na na-load na. Hindi ka makapagsumite ng bagong ulat hanggang makakonekta ka muli.",
  "Map data is available.": "Handa na ang datos ng mapa.",
  "Map data served by the shared service cache, updated {date}.": "Inihatid ng cache ng pinagsasaluhang serbisyo ang datos ng mapa; na-update noong {date}.",
  "Map data fetched at {date}.": "Nakuha ang datos ng mapa noong {date}.",
  "Reports in this map area are available.": "Handa na ang mga ulat sa bahaging ito ng mapa.",
  "Reports in this map area served by the shared service cache, updated {date}.": "Inihatid ng cache ng pinagsasaluhang serbisyo ang mga ulat sa bahaging ito ng mapa; na-update noong {date}.",
  "Reports in this map area fetched at {date}.": "Nakuha ang mga ulat sa bahaging ito ng mapa noong {date}.",
  "Updating reports in this map area…": "Ina-update ang mga ulat sa bahaging ito ng mapa…",
  "Reports in this map area could not be updated. Showing the previous map data.": "Hindi ma-update ang mga ulat sa bahaging ito ng mapa. Ipinapakita ang nakaraang datos ng mapa.",
  "Loading latest map data…": "Nilo-load ang pinakabagong datos ng mapa…",
  "Emergency safety": "Pangkaligtasang pang-emergency",
  "For immediate danger, call 911": "Para sa agarang panganib, tumawag sa 911",
  "This reporting system does not dispatch responders or replace official warnings. If flooding threatens life or safety, call the nationwide emergency hotline first.": "Ang sistemang ito ng pag-uulat ay hindi nagpapadala ng mga reresponde at hindi kapalit ng mga opisyal na babala. Kung may panganib sa buhay o kaligtasan dahil sa baha, tumawag muna sa pambansang emergency hotline.",
  "Call 911": "Tumawag sa 911",
  "Official PAGASA flood guidance": "Opisyal na gabay ng PAGASA tungkol sa baha",
  "Enable JavaScript to use the flood map.": "Paganahin ang JavaScript upang magamit ang mapa ng baha.",
  "Verified flood reports": "Mga beripikadong ulat ng baha",
  "Verified resident flood observations and recurring flood-prone areas across Puerto Princesa City.": "Mga beripikadong obserbasyon ng baha mula sa mga residente at mga lugar na madalas bahain sa Puerto Princesa City.",
  "Current advisory": "Kasalukuyang abiso",
  "Current advisory could not be loaded.": "Hindi ma-load ang kasalukuyang abiso.",
  "Open advisories": "Buksan ang mga abiso",
  "View all advisories": "Tingnan ang lahat ng abiso",
  "Rainfall in the past 24 hours": "Pag-ulan sa nakalipas na 24 oras",
  "Loading estimate": "Nilo-load ang pagtataya",
  "24-hour Open-Meteo weather model estimate for central Puerto Princesa.": "Tantiya ng modelo ng panahon mula sa Open-Meteo sa nakalipas na 24 oras para sa gitnang Puerto Princesa.",
  "Model estimate—not a rain gauge or an official warning.": "Tantiya ito ng modelo—hindi rain gauge o opisyal na babala.",
  "Retry estimate": "Subukang muli ang pagtataya",
  "Verified reports could not be loaded.": "Hindi ma-load ang mga beripikadong ulat.",
  "Retry map": "Subukang muli ang mapa",
  "Map tools": "Mga tool sa mapa",
  "My location": "Aking lokasyon",
  "Barangay boundaries": "Mga hangganan ng barangay",
  "Legend": "Legend",
  "Period": "Panahon",
  "Today": "Ngayong araw",
  "Last 7 days": "Nakaraang 7 araw",
  "Last 30 days": "Nakaraang 30 araw",
  "All time": "Lahat ng panahon",
  "Barangay": "Barangay",
  "All barangays": "Lahat ng barangay",
  "Depth": "Lalim",
  "All depths": "Lahat ng lalim",
  "Ankle": "Bukong-bukong",
  "Knee": "Tuhod",
  "Waist": "Baywang",
  "Chest or higher": "Dibdib o mas mataas",
  "Map of verified flood reports": "Mapa ng mga beripikadong ulat ng baha",
  "Report a flood": "Mag-ulat ng baha",
  "Map legend": "Legend ng mapa",
  "Filters": "Mga filter",
  "Numbered circles group nearby reports": "Pinagsasama ng mga numeradong bilog ang magkakalapit na ulat",
  "Verified reports": "Mga beripikadong ulat",
  "Barangays affected": "Mga apektadong barangay",
  "Most reported barangay": "Barangay na may pinakamaraming ulat",
  "Report list height": "Taas ng listahan ng ulat",
  "Show a peek of the report list": "Ipakita ang silip sa listahan ng ulat",
  "Show half-height report list": "Ipakita ang kalahati ng taas ng listahan ng ulat",
  "Show full-height report list": "Ipakita ang buong taas ng listahan ng ulat",
  "Peek": "Silip",
  "Half": "Kalahati",
  "Full": "Buong taas",
  "Reports in this view": "Mga ulat sa tanawing ito",
  "Loading reports": "Nilo-load ang mga ulat",
  "No verified flood reports match these filters.": "Walang beripikadong ulat ng baha na tumutugma sa mga filter na ito.",
  "No verified flood reports in this map area yet.": "Wala pang beripikadong ulat ng baha sa bahaging ito ng mapa.",
  "Clear filters": "I-clear ang mga filter",
  "Reports could not be loaded. Retry the map.": "Hindi ma-load ang mga ulat. Subukang muli ang mapa.",
  "Showing the 50 most recent reports. Narrow the period, barangay, or depth filters above to inspect other entries.": "Ipinapakita ang 50 pinakabagong ulat. Higpitan ang panahon, barangay, o lalim sa itaas upang makakita ng iba.",
  "Share where flooding is happening and how deep the water is. CDRRMO reviewers check every report before choosing whether an approximate location appears on the public map.": "Ibahagi kung saan may baha at gaano ito kalalim. Sinusuri ng mga tagasuri ng CDRRMO ang bawat ulat bago piliin kung lalabas ang tinatayang lokasyon sa pampublikong mapa.",
  "Report steps": "Mga hakbang sa pag-uulat",
  "Location": "Lokasyon",
  "Details": "Mga detalye",
  "Review and send": "Suriin at ipadala",
  "1. Choose the flood location": "1. Piliin ang lokasyon ng baha",
  "Tap anywhere on the map to drop a pin, use your device location, or enter coordinates below.": "Pindutin ang anumang bahagi ng mapa upang maglagay ng pin, gamitin ang lokasyon ng device mo, o ilagay ang mga coordinate sa ibaba.",
  "Choose flood location": "Piliin ang lokasyon ng baha",
  "Use my location": "Gamitin ang lokasyon ko",
  "Use map center": "Gamitin ang gitna ng mapa",
  "Enter coordinates manually": "Mano-manong ilagay ang mga coordinate",
  "Latitude": "Latitud",
  "Longitude": "Longhitud",
  "Next: Details": "Susunod: Mga detalye",
  "How verification works": "Paano isinasagawa ang beripikasyon",
  "Reports are checked before appearing on the public map. Reviewers can reject reports that are outside Puerto Princesa City, duplicates, incomplete, or not about flooding. For verified reports, they choose whether to publish an approximate map location or withhold it.": "Sinusuri ang mga ulat bago lumabas sa pampublikong mapa. Maaaring tanggihan ng mga tagasuri ang mga ulat na nasa labas ng Puerto Princesa City, doble, kulang ang detalye, o hindi tungkol sa baha. Para sa beripikadong ulat, pinipili nila kung ilalathala ang tinatayang lokasyon sa mapa o itatago ito.",
  "Help reviewers by placing an accurate pin, choosing the closest depth you can safely observe, and adding a landmark or road condition when it is safe to do so.": "Tulungan ang mga tagasuri sa pamamagitan ng tumpak na pin, pagpili ng pinakamalapit na lalim na ligtas mong nakikita, at pagdaragdag ng palatandaan o kondisyon ng kalsada kung ligtas itong gawin.",
  "Submission is not an emergency dispatch request and does not promise a verification time.": "Ang pagpapasa ay hindi hiling para sa emergency dispatch at walang ipinapangakong oras ng beripikasyon.",
  "2. Add flood details": "2. Idagdag ang mga detalye ng baha",
  "Start typing, then choose the matching barangay from the city boundary list.": "Mag-type, pagkatapos ay piliin ang katugmang barangay mula sa listahan ng hangganan ng lungsod.",
  "Do not enter or wade through floodwater to measure it. Select the closest depth you can safely observe; the illustrated bands are adult body references only.": "Huwag pumasok o lumusong sa tubig-baha para sukatin ito. Piliin ang pinakamalapit na lalim na ligtas mong nakikita; gabay lamang ang mga ilustradong antas batay sa katawan ng nasa hustong gulang.",
  "Photo (optional)": "Larawan (opsyonal)",
  "Only take a photo from a safe place. JPEG, PNG, or WebP up to 12 MB and 16 megapixels. Resized in your browser to a stripped JPEG under 500 KB—avoid capturing faces or plates.": "Kumuha lamang ng larawan mula sa ligtas na lugar. JPEG, PNG, o WebP na hanggang 12 MB at 16 megapixel. Pinapaliit ito ng browser sa JPEG na mas mababa sa 500 KB at inaalis ang metadata—iwasang makuhanan ang mga mukha o plaka.",
  "Choose a photo no larger than 16 megapixels.": "Pumili ng larawang hindi lalampas sa 16 megapixel.",
  "Report details changed while the photo was processing. Review and submit again.": "Nagbago ang detalye ng ulat habang pinoproseso ang larawan. Suriin at isumite itong muli.",
  "Notes (optional)": "Mga tala (opsyonal)",
  "Mention landmarks, road passability, or drainage. Omit names, phone numbers, or house numbers.": "Banggitin ang mga palatandaan, kung madaraanan ang kalsada, o daloy ng kanal. Huwag magsama ng pangalan, numero ng telepono, o numero ng bahay.",
  "Unfinished report": "Hindi pa tapos na ulat",
  "Your unfinished report is kept only in this browser tab until you submit or clear it.": "Ang hindi pa tapos na ulat ay pinananatili lamang sa tab ng browser na ito hanggang ipadala o i-clear mo ito.",
  "Your unfinished report was restored for this browser tab. Location, barangay, depth, notes, and the current step are kept only until this tab session ends.": "Naibalik ang hindi pa tapos na ulat para sa tab na ito. Ang lokasyon, barangay, lalim, tala, at kasalukuyang hakbang ay pinananatili lamang hanggang matapos ang session ng tab na ito.",
  "Clear unfinished report": "I-clear ang hindi pa tapos na ulat",
  "Any photo must be selected again after a refresh; photo files are never stored in this browser tab.": "Dapat piliin muli ang anumang larawan pagkatapos mag-refresh; hindi kailanman iniimbak ang mga file ng larawan sa tab na ito.",
  "Still there?": "Nariyan ka pa ba?",
  "You have been inactive. Continue working or this session will end in": "Wala kang ginagawa. Magpatuloy o matatapos ang session pagkalipas ng",
  "seconds.": "segundo.",
  "Stay on this page": "Manatili sa pahinang ito",
  "Your unfinished report is kept only for this browser tab until you submit or clear it.": "Ang hindi pa tapos na ulat ay pinananatili lamang para sa tab ng browser na ito hanggang ipadala o i-clear mo ito.",
  "Back: Location": "Bumalik: Lokasyon",
  "3. Review your report": "3. Suriin ang ulat mo",
  "Confirm the barangay, location, and depth before sending.": "Kumpirmahin ang barangay, lokasyon, at lalim bago ipadala.",
  "Coordinates": "Mga coordinate",
  "Water depth": "Lalim ng tubig",
  "Choose a barangay from the city boundary list. Check the spelling or return to the location step.": "Pumili ng barangay mula sa listahan ng hangganan ng lungsod. Suriin ang baybay o bumalik sa hakbang ng lokasyon.",
  "Notes": "Mga tala",
  "Photo": "Larawan",
  "No photo attached": "Walang kalakip na larawan",
  "Selected flood report photo": "Piniling larawan para sa ulat ng baha",
  "Connect to complete the security check.": "Kumonekta upang makumpleto ang pagsusuring pangseguridad.",
  "Back: Details": "Bumalik: Mga detalye",
  "Submit report": "Ipadala ang ulat",
  "Report received": "Natanggap ang ulat",
  "Your report is waiting for CDRRMO review. If approved for public mapping, its location is shown only approximately. Keep your reference ID below.": "Naghihintay ng pagsusuri ng CDRRMO ang ulat mo. Kung aprubado para sa pampublikong mapa, tinatayang lokasyon lamang ang ipapakita. Itabi ang reference ID sa ibaba.",
  "Copy reference ID": "Kopyahin ang reference ID",
  "Report another": "Mag-ulat muli",
  "Back to map": "Bumalik sa mapa",
  "Flood statistics": "Mga istatistika ng baha",
  "Aggregated counts across verified flood reports and verification turnaround.": "Pinagsamang bilang ng mga beripikadong ulat ng baha at bilis ng beripikasyon.",
  "Print this page": "I-print ang pahinang ito",
  "Verified reports (all time)": "Mga beripikadong ulat (lahat ng panahon)",
  "Average verification time": "Karaniwang oras ng beripikasyon",
  "Statistics could not be loaded.": "Hindi ma-load ang mga istatistika.",
  "Retry statistics": "Subukang muli ang mga istatistika",
  "Verified floods per barangay (last 30 days)": "Mga beripikadong baha kada barangay (nakaraang 30 araw)",
  "Verified floods per month": "Mga beripikadong baha kada buwan",
  "Verified reports by water depth": "Mga beripikadong ulat ayon sa lalim ng tubig",
  "Verified reports (count)": "Mga beripikadong ulat (dami)",
  "Active flood watches, warnings, and municipal updates published by CDRRMO.": "Mga aktibong abiso, babala sa pagbaha, at anunsyo mula sa CDRRMO.",
  "Email": "Email",
  "Password": "Password",
  "Log in": "Mag-log in",
  "Authorized reviewer access": "Awtorisadong access ng tagasuri",
  "Only allowlisted reviewer accounts can open protected reports and advisories.": "Tanging mga account ng tagasuri na nasa allowlist ang makakabukas ng mga protektadong ulat at abiso.",
  "Only allowlisted reviewer accounts with a verified authenticator-app MFA factor can open protected reports and advisories.": "Tanging mga account ng tagasuri na nasa allowlist at may beripikadong MFA sa authenticator app ang makakabukas ng mga protektadong ulat at abiso.",
  "Verify reviewer sign-in": "Beripikahin ang pag-sign in ng tagasuri",
  "Enter the current code from your authenticator app. Private reviewer access requires MFA.": "Ilagay ang kasalukuyang code mula sa iyong authenticator app. Kailangan ang MFA para sa pribadong access ng tagasuri.",
  "Authenticator": "Authenticator",
  "Verification code": "Code ng beripikasyon",
  "Verify code": "Beripikahin ang code",
  "Forgot password?": "Nakalimutan ang password?",
  "Reviewer account recovery": "Pagbawi ng account ng tagasuri",
  "Choose a new password": "Pumili ng bagong password",
  "Use at least 12 characters. After saving, sign in again with the new password.": "Gumamit ng hindi bababa sa 12 character. Pagkatapos i-save, mag-sign in muli gamit ang bagong password.",
  "New password": "Bagong password",
  "Confirm new password": "Kumpirmahin ang bagong password",
  "For security, this recovery session is cleared after you save or leave.": "Para sa seguridad, nililinis ang recovery session na ito pagkatapos mong mag-save o umalis.",
  "Save new password": "I-save ang bagong password",
  "Back to sign in": "Bumalik sa pag-sign in",
  "Pending": "Naghihintay",
  "Verified": "Beripikado",
  "Rejected": "Tinanggihan",
  "Rainfall (24h, model estimate)": "Pag-ulan (24 oras, tantiya ng modelo)",
  "On this page: Loading pending review details…": "Sa pahinang ito: Nilo-load ang mga detalye ng nakabinbing pagsusuri…",
  "Refresh reports": "I-refresh ang mga ulat",
  "Export filtered CSV": "I-export ang na-filter na CSV",
  "Log out": "Mag-log out",
  "Status": "Katayuan",
  "All statuses": "Lahat ng katayuan",
  "From date": "Mula sa petsa",
  "Through date": "Hanggang sa petsa",
  "The end date must be on or after the start date.": "Dapat kapareho o mas huli sa petsa ng simula ang petsa ng pagtatapos.",
  "Apply filters": "Ilapat ang mga filter",
  "Verify selected": "Beripikahin ang mga napili",
  "Reject selected": "Tanggihan ang mga napili",
  "0 selected": "0 ang napili",
  "Flood reports table": "Talahanayan ng mga ulat ng baha",
  "Select all pending reports on this page": "Piliin ang lahat ng nakabinbing ulat sa pahinang ito",
  "Time (Manila)": "Oras (Maynila)",
  "Swipe or scroll sideways to see every column.": "I-swipe o mag-scroll nang pahalang upang makita ang lahat ng column.",
  "Previous": "Nakaraan",
  "Next": "Susunod",
  "Report details": "Mga detalye ng ulat",
  "Verify reports": "Beripikahin ang mga ulat",
  "Change public release": "Baguhin ang pampublikong paglalathala",
  "Choose what the public can see for this verified report.": "Piliin kung ano ang makikita ng publiko para sa beripikadong ulat na ito.",
  "Public release settings": "Mga setting ng pampublikong paglalathala",
  "Location visibility": "Pagkakita ng lokasyon",
  "Choose before verifying": "Piliin bago beripikahin",
  "Publish approximate map location": "Ipakita ang tinatayang lokasyon sa mapa",
  "Withhold location from the public map": "Huwag ipakita ang lokasyon sa pampublikong mapa",
  "Approximate locations are snapped to a roughly 220-metre grid. Exact submitted coordinates stay available only to allowlisted reviewers.": "Ang tinatayang lokasyon ay inilalagay sa grid na humigit-kumulang 220 metro. Ang eksaktong coordinate na isinumite ay para lamang sa mga tagasuring nasa allowlist.",
  "Publish the attached photo publicly": "Ipakita sa publiko ang kalakip na larawan",
  "Photos remain private unless this is selected. Check for faces, plates, addresses, and other identifying details first.": "Mananatiling pribado ang mga larawan maliban kung pipiliin ito. Suriin muna kung may mukha, plaka, address, at iba pang impormasyong makakakilala.",
  "Photos stay private unless an approximate map location is also released.": "Mananatiling pribado ang mga larawan maliban kung inilalathala rin ang tinatayang lokasyon sa mapa.",
  "This selection has no attached photo. Any photo remains private.": "Walang kalakip na larawan ang napiling ito. Mananatiling pribado ang anumang larawan.",
  "Resident note": "Tala ng residente",
  "Withhold note from the public map": "Huwag ipakita ang tala sa pampublikong mapa",
  "Publish original note": "Ipakita ang orihinal na tala",
  "Publish a redacted note": "Ipakita ang tinanggalang tala",
  "Redacted public note": "Tinanggalang pampublikong tala",
  "Notes stay private unless you explicitly publish the original text or enter a redacted public version.": "Mananatiling pribado ang mga tala maliban kung tahasan mong inilalathala ang orihinal na teksto o naglalagay ng tinanggalang pampublikong bersyon.",
  "Remove names, phone numbers, house numbers, addresses, faces, plates, and other identifying details.": "Alisin ang mga pangalan, numero ng telepono, numero ng bahay, address, mukha, plaka, at iba pang impormasyong makakakilala.",
  "This selection has no resident note. Any public note remains withheld.": "Walang tala mula sa residente ang napiling ito. Mananatiling nakatago ang anumang pampublikong tala.",
  "For a bulk review, withhold notes or publish their original text. Redact one report at a time.": "Para sa maramihang pagsusuri, itago ang mga tala o ilathala ang orihinal na teksto nito. Magtanggal ng detalye nang paisa-isang ulat.",
  "Verify with these settings": "Beripikahin gamit ang mga setting na ito",
  "Save public release": "I-save ang pampublikong paglalathala",
  "Choose whether to publish an approximate location or withhold it.": "Piliin kung ilalathala ang tinatayang lokasyon o itatago ito.",
  "Choose whether to publish, redact, or withhold the resident note.": "Piliin kung ilalathala, tatanggalan ng detalye, o itatago ang tala ng residente.",
  "Enter a redacted public note of 1 to 500 characters.": "Maglagay ng tinanggalang pampublikong tala na may 1 hanggang 500 character.",
  "Public location": "Pampublikong lokasyon",
  "Approximate map location": "Tinatayang lokasyon sa mapa",
  "Withheld": "Itinago",
  "Public photo": "Pampublikong larawan",
  "Public note": "Pampublikong tala",
  "Published": "Nailathala",
  "Published original": "Nailathalang orihinal",
  "Published redaction": "Nailathalang tinanggalang bersyon",
  "Confirm review action": "Kumpirmahin ang pagkilos sa pagsusuri",
  "Continue": "Magpatuloy",
  "Cancel": "Kanselahin",
  "Reject reports": "Tanggihan ang mga ulat",
  "Common reasons": "Mga karaniwang dahilan",
  "Duplicate": "Dobleng ulat",
  "Possible duplicates": "Mga posibleng dobleng ulat",
  "No recent reports nearby at the same depth.": "Walang kamakailang ulat sa malapit sa parehong lalim.",
  "Reject as duplicate": "Tanggihan bilang doble",
  "Open": "Buksan",
  "Outside the city": "Nasa labas ng lungsod",
  "Not a flood": "Hindi baha",
  "Unclear photo": "Malabong larawan",
  "Reject reason": "Dahilan ng pagtanggi",
  "Confirm rejection": "Kumpirmahin ang pagtanggi",
  "Flood report photo": "Larawan sa ulat ng baha",
  "Close photo preview": "Isara ang preview ng larawan",
  "Close": "Isara",
  "Larger resident-submitted flood photo": "Pinalaking larawang ipinasa ng residente kasama ng ulat ng baha",
  "Manage advisories": "Pamahalaan ang mga abiso",
  "Title": "Pamagat",
  "Message": "Mensahe",
  "Severity": "Tindi",
  "Information": "Impormasyon",
  "Watch": "Pagbabantay",
  "Warning": "Babala",
  "Expires (Manila time)": "Mag-e-expire (oras sa Maynila)",
  "Publish advisory": "I-publish ang abiso",
  "Cancel edit": "Kanselahin ang pag-edit",
  "Privacy notice": "Paunawa sa privacy",
  "How submitted flood locations, descriptions, and browser data are handled.": "Paano pinangangasiwaan ang mga ipinasang lokasyon ng baha, paglalarawan, at data ng browser.",
  "Privacy at a glance": "Buod ng privacy",
  "What is collected": "Ano ang kinokolekta",
  "Your chosen location, barangay, water depth, submission time, and any notes or photo you add.": "Ang pinili mong lokasyon, barangay, lalim ng tubig, oras ng pagpapasa, at anumang tala o larawang idagdag mo.",
  "Who can see it": "Sino ang makakakita nito",
  "CDRRMO reviewers can see exact report details. A reviewer chooses whether a verified report has an approximate map location, public note, or public photo.": "Makikita ng mga tagasuri ng CDRRMO ang eksaktong detalye ng ulat. Pinipili ng tagasuri kung may tinatayang lokasyon sa mapa, pampublikong tala, o pampublikong larawan ang beripikadong ulat.",
  "How long": "Gaano katagal",
  "Unverified or rejected reports are kept for up to 30 days. Verified reports and any approved public map release are kept for up to 24 months; private photos follow the same report period. Unfinished report fields are kept only in this browser tab's session so a refresh can restore your location, barangay, depth, notes, and current step. Clear the unfinished report or submit it to remove that session draft; photo files are never saved and must be selected again.": "Ang mga hindi pa nabe-verify o tinanggihang ulat ay pinananatili nang hanggang 30 araw. Ang mga nabe-verify na ulat at anumang inaprubahang public map release ay pinananatili nang hanggang 24 na buwan; kapareho ng panahon ng ulat ang mga pribadong larawan. Ang mga field ng hindi pa tapos na ulat ay pinananatili lamang sa session ng tab na ito upang maibalik pagkatapos mag-refresh ang lokasyon, barangay, lalim, tala, at kasalukuyang hakbang. I-clear o ipadala ang hindi pa tapos na ulat upang alisin ang draft sa session; hindi iniimbak ang mga file ng larawan at dapat piliin muli.",
  "Reporting requires no resident account. A report contains your chosen location, barangay, water depth, submission time, and any notes or photo you add. Your browser asks before sharing your device location. Avoid including names, phone numbers, faces, house numbers, vehicle plates, or other identifying details.": "Hindi kailangan ng resident account para mag-ulat. Nilalaman ng ulat ang pinili mong lokasyon, barangay, lalim ng tubig, oras ng pagpapasa, at anumang tala o larawang idagdag mo. Hihingi muna ng pahintulot ang browser bago ibahagi ang lokasyon ng device mo. Iwasang magsama ng pangalan, numero ng telepono, mukha, numero ng bahay, plaka ng sasakyan, o iba pang impormasyong makakakilala sa tao.",
  "CDRRMO reviewers can see pending and rejected reports, including the exact location you choose. When a report is verified, reviewers must choose whether to show a location, note, or attached photo. Any released location is snapped to an approximately 220-metre grid, not shown at the exact submitted point. Notes and photos stay private by default; a reviewer can publish an original note, publish a redacted note, or withhold it. Public map entries show the reporting date, not the precise submission time.": "Makikita ng mga tagasuri ng CDRRMO ang mga nakabinbin at tinanggihang ulat, kabilang ang eksaktong lokasyong pinili mo. Kapag beripikado ang ulat, dapat piliin ng tagasuri kung ipapakita ang lokasyon, tala, o kalakip na larawan. Anumang inilathalang lokasyon ay inilalagay sa grid na humigit-kumulang 220 metro, hindi sa eksaktong puntong isinumite. Pribado bilang default ang mga tala at larawan; maaaring ilathala ng tagasuri ang orihinal na tala, isang tinanggalang tala, o itago ito. Ipinapakita ng pampublikong mapa ang petsa ng ulat, hindi ang eksaktong oras ng pagpapasa.",
  "The browser resizes and re-encodes photos as JPEG to strip embedded EXIF metadata. Visual details in a photo can still identify people or places, so reviewers should withhold photos that show faces, plates, addresses, or other identifying details.": "Binabago ng browser ang laki at kino-convert ang mga larawan sa JPEG upang alisin ang naka-embed na EXIF metadata. Maaari pa ring makakilala ng tao o lugar mula sa nakikitang detalye ng larawan, kaya dapat itago ng mga tagasuri ang mga larawang may mukha, plaka, address, o iba pang impormasyong makakakilala.",
  "Cloudflare Turnstile checks submissions. The server uses a keyed hash of the connection IP for short-term rate limiting. Your browser requests map tiles from the configured tile provider. The admin dashboard requests weather model estimates from Open-Meteo.": "Sinusuri ng Cloudflare Turnstile ang mga ipinapasang ulat. Gumagamit ang server ng keyed hash ng IP ng koneksyon para pansamantalang limitahan ang dami ng kahilingan. Humihingi ang browser ng mga tile ng mapa mula sa itinakdang provider. Humihingi ang admin dashboard ng pagtataya ng panahon mula sa Open-Meteo.",
  "Reports, reviews, and advisories are stored in the PPFM service. The site keeps only unfinished report fields in session-only browser storage for the current tab: location, barangay, depth, notes, and the current report step. This draft is removed when you submit or clear it, and it is not shared with the service. Photo files are never persisted by the site and must be selected again after a refresh. Review decisions are not stored on your device.": "Ang mga ulat, pagsusuri, at abiso ay iniimbak sa serbisyong PPFM. Pinananatili lamang ng site ang mga field ng hindi pa tapos na ulat sa session-only na storage ng browser para sa kasalukuyang tab: lokasyon, barangay, lalim, tala, at kasalukuyang hakbang ng ulat. Inaalis ang draft kapag ipinadala o ni-clear mo ito, at hindi ito ibinabahagi sa serbisyo. Hindi kailanman iniimbak ng site ang mga file ng larawan at dapat piliin muli pagkatapos mag-refresh. Hindi iniimbak sa device mo ang mga desisyon sa pagsusuri.",
  "Back to flood map": "Bumalik sa mapa ng baha",
  "Accessibility statement": "Pahayag sa accessibility",
  "Design standards, keyboard access, and non-visual map alternatives.": "Mga pamantayan sa disenyo, paggamit gamit ang keyboard, at tekstuwal na alternatibo sa mapa.",
  "This service aims to meet WCAG 2.1 Level AA. This is a target, not a certification.": "Layunin ng serbisyong ito na matugunan ang WCAG 2.1 Level AA. Target ito, hindi sertipikasyon.",
  "Known limitations": "Mga kilalang limitasyon",
  "Reports in this view list": "listahan ng Mga ulat sa tanawing ito",
  "Report an accessibility barrier": "Mag-ulat ng hadlang sa accessibility",
  "No barrier-reporting contact has been configured for this service.": "Wala pang itinakdang contact para sa pag-uulat ng hadlang sa accessibility sa serbisyong ito.",
  "Dismiss message": "Isara ang mensahe",
  "Quick report": "Mabilis na pag-uulat",
  "About this portal": "Tungkol sa portal na ito",
  "Shared public flood reporting, verified observations, advisories, and flood-prone area mapping for Puerto Princesa City.": "Pinagsasaluhang pampublikong pag-uulat ng baha, beripikadong obserbasyon, mga abiso, at pagmamapa ng mga lugar na madaling bahain para sa Puerto Princesa City.",
  "Verified flood map": "Beripikadong mapa ng baha",
  "Submit a flood report": "Magpasa ng ulat ng baha",
  "Active advisories": "Mga aktibong abiso",
  "Data sources": "Mga pinagmulan ng datos",
  "HDX COD-AB v03 boundary data": "Datos ng hangganan ng HDX COD-AB v03",
  "Source features valid 13 February 2025, retrieved 7 December 2026 (": "Balido ang datos noong 13 Pebrero 2025, nakuha noong 7 Disyembre 2026 (",
  "Open-Meteo forecast API": "Forecast API ng Open-Meteo",
  "OpenStreetMap contributors": "Mga nag-ambag sa OpenStreetMap",
  "CDRRMO contact": "Contact ng CDRRMO",
  "Official emergency contact details have not been configured for this service.": "Wala pang itinakdang opisyal na detalye ng contact para sa serbisyong ito.",
  "Privacy & legal": "Privacy at legal",
  "Data Privacy Act of 2012 (RA 10173)": "Data Privacy Act of 2012 (RA 10173)",
  "Puerto Princesa Flood Map": "Mapa ng Baha sa Puerto Princesa",
  "Map filters applied.": "Inilapat ang mga filter ng mapa.",
  "Map filters cleared.": "Inalis ang mga filter ng mapa.",
  "Flood-prone zone: {minimum} or more verified reports within about {radius} m in {days} days": "Lugar na madaling bahain: {minimum} o higit pang beripikadong ulat sa loob ng humigit-kumulang {radius} m at {days} araw",
  "Depth markers show reported water depth, not PAGASA warning levels.": "Ang mga marker ng lalim ay nagpapakita ng iniulat na lalim ng tubig, hindi antas ng babala ng PAGASA.",
  "No reports match these filters.": "Walang ulat na tumutugma sa mga filter na ito.",
  "Select a report to review its location, photo, and notes.": "Pumili ng ulat upang suriin ang lokasyon, larawan, at mga tala nito.",
  "Photo unavailable.": "Hindi available ang larawan.",
  "No active advisories.": "Walang aktibong abiso.",
  "Reference ID:": "Reference ID:",
  "Stats": "Istatistika",
  "Alerts": "Abiso",
  "The interactive map canvas is visual. A keyboard-navigable text alternative showing the currently filtered reports is on the Map page.": "Biswal ang interactive na mapa. May tekstuwal na alternatibo sa pahina ng Mapa na maaaring gamitin gamit ang keyboard at nagpapakita ng mga kasalukuyang naka-filter na ulat.",
  "Open the Map page report list": "Buksan ang listahan ng ulat sa pahina ng Mapa",
  "Loading advisories": "Nilo-load ang mga abiso",
  "Advisories could not be loaded.": "Hindi ma-load ang mga abiso.",
  "Retry advisories": "Subukang muli ang mga abiso",
  "Expires {date} (Manila time)": "Mag-e-expire sa {date} (oras sa Maynila)",
  "Expired": "Nag-expire na",
  "Edit": "I-edit",
  "Delete": "Burahin",
  "Save advisory": "I-save ang abiso",
  "Advisory deleted.": "Binura ang abiso.",
  "Enter a title and message of at least three characters, and an expiry in the future.": "Maglagay ng pamagat at mensaheng may hindi bababa sa tatlong character, at petsa ng pag-expire sa hinaharap.",
  "Advisory updated.": "Na-update ang abiso.",
  "Advisory published.": "Na-publish ang abiso.",
  "No verified reports yet.": "Wala pang beripikadong ulat.",
  "Loading chart": "Nilo-load ang chart",
  "Loading summary": "Nilo-load ang buod",
  "Summary unavailable.": "Hindi available ang buod.",
  "Estimate unavailable": "Hindi available ang pagtataya",
  "Last content review: {date}. Manual assistive technology review is pending.": "Huling pagsusuri ng nilalaman: {date}. Nakabinbin pa ang manu-manong pagsusuri gamit ang assistive technology.",
  "Life-threatening flooding?": "Banta sa buhay ang baha?",
  "Boundary match: {barangay}. You can change the barangay.": "Tugma sa hangganan: {barangay}. Maaari mong palitan ang barangay.",
  "Choose a location inside the Puerto Princesa reporting area.": "Pumili ng lokasyon sa loob ng lugar ng pag-uulat ng Puerto Princesa.",
  "Choose a location on the map or enter latitude and longitude.": "Pumili ng lokasyon sa mapa o ilagay ang latitud at longhitud.",
  "Pin set. Choose the barangay manually if you know the location is within the city.": "Itinakda ang pin. Piliin nang mano-mano ang barangay kung alam mong nasa loob ng lungsod ang lokasyon.",
  "Choose a JPEG, PNG, or WebP photo up to 12 MB.": "Pumili ng JPEG, PNG, o WebP na larawan na hanggang 12 MB.",
  "The selected image could not be opened.": "Hindi mabuksan ang napiling larawan.",
  "The processed JPEG is too large. Try another photo.": "Masyadong malaki ang naprosesong JPEG. Subukan ang ibang larawan.",
  "Select report in {barangay}": "Piliin ang ulat sa barangay na {barangay}",
  "Resident-submitted flood photo": "Larawang ipinasa ng residente kasama ng ulat ng baha",
  "Open photo preview": "Buksan ang preview ng larawan",
  "Open larger flood photo preview": "Buksan ang pinalaking preview ng larawan ng baha",
  "Verify": "Beripikahin",
  "Reject": "Tanggihan",
  "Reviewed": "Sinuri",
  "Reviewer": "Tagasuri",
  "Location is outside Puerto Princesa City. Move the pin or enter coordinates in the city.": "Nasa labas ng Puerto Princesa City ang lokasyon. Ilipat ang pin o maglagay ng mga coordinate sa loob ng lungsod.",
  "Location is unavailable. Use the map or enter coordinates.": "Hindi available ang lokasyon. Gamitin ang mapa o maglagay ng mga coordinate.",
  "This browser does not support geolocation.": "Hindi sinusuportahan ng browser na ito ang geolocation.",
  "Choose a water depth before continuing.": "Pumili ng lalim ng tubig bago magpatuloy.",
  "Secure reporting is temporarily unavailable. Please try again later.": "Pansamantalang hindi magagamit ang secure na pag-uulat. Subukang muli mamaya.",
  "Report security could not start. Reload the page and try again.": "Hindi masimulan ang seguridad ng ulat. I-reload ang pahina at subukang muli.",
  "Secure reporting is available on the published site. This preview address cannot complete the security check.": "Available ang secure na pag-uulat sa naka-publish na site. Hindi makukumpleto ng preview address na ito ang pagsusuring pangseguridad.",
  "Open the published reporting site": "Buksan ang naka-publish na site ng pag-uulat",
  "Security check complete.": "Kumpleto na ang pagsusuring pangseguridad.",
  "The security check expired. Complete it again.": "Nag-expire ang pagsusuring pangseguridad. Kumpletuhin itong muli.",
  "Security check unavailable. Reconnect or reload to try again.": "Hindi available ang pagsusuring pangseguridad. Kumonekta muli o i-reload ang pahina at subukang muli.",
  "Could not copy the reference ID. Try again in a secure browser tab.": "Hindi makopya ang reference ID. Subukang muli sa secure na tab ng browser.",
  "Reference ID copied.": "Nakopya ang reference ID.",
  "Complete the security check before submitting.": "Kumpletuhin ang pagsusuring pangseguridad bago ipadala.",
  "Pin a location inside the Puerto Princesa reporting area. Check the latitude and longitude.": "Maglagay ng pin sa loob ng lugar ng pag-uulat ng Puerto Princesa. Suriin ang latitud at longhitud.",
  "This account is outside the CDRRMO reviewer allowlist.": "Nasa labas ng allowlist ng CDRRMO reviewer ang account na ito.",
  "Log in to review reports.": "Mag-log in upang suriin ang mga ulat.",
  "Log in to manage public report release.": "Mag-log in upang pamahalaan ang paglabas ng ulat sa publiko.",
  "Log in to delete reports.": "Mag-log in upang magbura ng mga ulat.",
  "Log in to manage advisories.": "Mag-log in upang pamahalaan ang mga abiso.",
  "Enter a barangay name between 2 and 60 characters.": "Maglagay ng pangalan ng barangay na 2 hanggang 60 character.",
  "Select a water depth.": "Pumili ng lalim ng tubig.",
  "Keep notes within 500 characters.": "Panatilihin ang mga tala sa loob ng 500 character.",
  "Verification expired or failed. Complete a fresh security check.": "Nag-expire o nabigo ang beripikasyon. Kumpletuhin ang bagong pagsusuring pangseguridad.",
  "A recent report already describes flooding nearby at this depth.": "May kamakailang ulat na naglalarawan ng baha sa malapit sa parehong lalim.",
  "Choose the barangay that contains the selected pin.": "Piliin ang barangay na kinaroroonan ng napiling pin.",
  "A verified reviewer MFA factor is required. Ask the project owner to enroll an authenticator app.": "Kailangan ang beripikadong MFA factor ng tagasuri. Hilingin sa project owner na mag-enroll ng authenticator app.",
  "Enter the current code from your authenticator app.": "Ilagay ang kasalukuyang code mula sa iyong authenticator app.",
  "MFA verification did not produce a secure reviewer session.": "Hindi nakagawa ang MFA verification ng secure na session ng tagasuri.",
  "The account is not an authorized PPFM reviewer.": "Hindi awtorisadong tagasuri ng PPFM ang account.",
  "Your reviewer session ended. Sign in again.": "Natapos ang session ng tagasuri. Mag-log in muli.",
  "That verification code was not accepted. Check the code and try again.": "Hindi tinanggap ang verification code. Suriin ang code at subukang muli.",
  "MFA verification was canceled.": "Kinansela ang MFA verification.",
  "Enter the current 6 to 8 digit code from your authenticator app.": "Ilagay ang kasalukuyang 6 hanggang 8 digit na code mula sa iyong authenticator app.",
  "This report ID was already used. Change the report details and try again.": "Nagamit na ang ID ng ulat na ito. Baguhin ang mga detalye ng ulat at subukang muli.",
  "Upload a valid JPEG no larger than 500 KB and 800 pixels per side.": "Mag-upload ng wastong JPEG na hindi hihigit sa 500 KB at 800 pixel bawat gilid.",
  "Check the report details and try again.": "Suriin ang mga detalye ng ulat at subukang muli.",
  "Too many report attempts. Try again in a few minutes.": "Masyadong maraming pagsubok sa pag-uulat. Subukang muli pagkalipas ng ilang minuto.",
  "Too many requests. Try again in a few minutes.": "Masyadong maraming kahilingan. Subukang muli pagkalipas ng ilang minuto.",
  "The shared service is temporarily unavailable. Try again later.": "Pansamantalang hindi available ang pinagsasaluhang serbisyo. Subukang muli mamaya.",
  "The request is too large. Try a smaller photo or shorter report.": "Masyadong malaki ang kahilingan. Subukan ang mas maliit na larawan o mas maikling ulat.",
  "The report could not be read. Refresh the page and try again.": "Hindi mabasa ang ulat. I-refresh ang pahina at subukang muli.",
  "The shared server could not be reached. Check your connection and try again.": "Hindi maabot ang pinagsasaluhang server. Suriin ang koneksyon at subukang muli.",
  "The shared service could not complete that request. Try again.": "Hindi natapos ng pinagsasaluhang serbisyo ang kahilingang iyon. Subukang muli.",
  "The shared service denied that request.": "Tinanggihan ng pinagsasaluhang serbisyo ang kahilingang iyon.",
  "The report changed. Refresh the reviewer page and try again.": "Nagbago ang ulat. I-refresh ang pahina ng tagasuri at subukang muli.",
  "The report could not be found. Refresh the reviewer page.": "Hindi makita ang ulat. I-refresh ang pahina ng tagasuri.",
  "Check the selected report and deletion reason, then try again.": "Suriin ang napiling ulat at dahilan ng pagbura, pagkatapos ay subukang muli.",
  "The report was not deleted. Try again.": "Hindi nabura ang ulat. Subukang muli.",
  "The shared flood-reporting service is not configured.": "Hindi naka-configure ang pinagsasaluhang serbisyo ng pag-uulat ng baha.",
  "Report permanently deleted.": "Permanenteng nabura ang ulat.",
  "Report permanently deleted. Refresh reports to update the queue.": "Permanenteng nabura ang ulat. I-refresh ang mga ulat upang ma-update ang queue.",
  "Type DELETE to confirm permanent removal.": "I-type ang DELETE upang kumpirmahin ang permanenteng pagbura.",
  "Enter a deletion reason of 1 to 500 characters.": "Maglagay ng dahilan ng pagbura na 1 hanggang 500 character.",
  "Delete report permanently?": "Permanenteng burahin ang ulat?",
  "This removes the report, its public release, and any attached photo. This cannot be undone.": "Aalisin nito ang ulat, ang pampublikong release nito, at anumang kalakip na larawan. Hindi na ito maibabalik.",
  "Reason for deletion": "Dahilan ng pagbura",
  "to confirm": "upang kumpirmahin",
  "Delete permanently": "Permanenteng burahin",
  "The attached photo reference is invalid.": "Hindi wasto ang reference ng kalakip na larawan.",
  "This report changed. Refresh the reviewer page and try again.": "Nagbago ang ulat. I-refresh ang pahina ng tagasuri at subukang muli.",

  "Protected report intake is not enabled.": "Hindi naka-enable ang protektadong pagtanggap ng ulat.",
  "Connect to submit a report. Your unfinished fields stay only in this browser tab until you submit or clear them.": "Kumonekta upang magsumite ng ulat. Ang mga field ng hindi pa tapos na ulat ay nananatili lamang sa tab ng browser na ito hanggang ipadala o i-clear mo ito.",
  "Map data could not be loaded. Reconnect and try again.": "Hindi ma-load ang datos ng mapa. Kumonekta muli at subukang muli.",
  "Map centered on your device location.": "Nakasentro ang mapa sa lokasyon ng iyong device.",
  "Your browser does not support location. Pan the map or use the report location tools instead.": "Hindi sinusuportahan ng iyong browser ang lokasyon. I-drag ang mapa o gamitin ang mga tool sa lokasyon ng ulat.",
  "Location is unavailable. Check permission or use the report location tools instead.": "Hindi available ang lokasyon. Suriin ang pahintulot o gamitin ang mga tool sa lokasyon ng ulat.",
  "Barangay boundary lines are unavailable. Try again when connected.": "Hindi available ang mga linya ng hangganan ng barangay. Subukang muli kapag konektado.",
  "Barangay boundaries unavailable.": "Hindi available ang mga hangganan ng barangay.",
  "Date not configured": "Walang date na naka-configure",
  "Admin filters applied.": "Inilapat ang mga filter ng admin.",
  "If this email is eligible for reviewer sign-in, reset instructions are on the way.": "Kung ang email na ito ay kwalipikado para sa pag-sign in ng tagasuri, papunta na ang mga tagubilin sa pag-reset.",
  "This password reset link is invalid or expired. Request a new reset email.": "Hindi wasto o nag-expire na ang link para sa pag-reset ng password. Humiling ng bagong email para sa pag-reset.",
  "Passwords do not match.": "Hindi magkatugma ang mga password.",
  "Use at least {count} characters for your new password.": "Gumamit ng hindi bababa sa {count} character para sa bagong password.",
  "Password updated. Sign in with your new password.": "Na-update ang password. Mag-sign in gamit ang bagong password.",
  "Password update could not be completed. Request a new reset email and try again.": "Hindi makumpleto ang pag-update ng password. Humiling ng bagong email para sa pag-reset at subukang muli.",
  "Enter a reason for rejecting the report.": "Maglagay ng dahilan sa pagtanggi sa ulat.",
  "The selected reports were already reviewed.": "Nasuri na ang mga napiling ulat.",
  "On this page: No pending reports on this page.": "Sa pahinang ito: Walang nakabinbing ulat sa pahinang ito.",
  "Security check": "Pagsusuring pangseguridad",
  "minutes old": "minuto na ang tanda",
  "{count} selected": "{count} ang napili",
  "{count} report selected for rejection.": "Napili ang {count} ulat para tanggihan.",
  "{count} reports selected for rejection.": "Napili ang {count} ulat para tanggihan.",
  "Verify selected reports?": "Beripikahin ang mga napiling ulat?",
  "Continue to rejection?": "Magpatuloy sa pagtanggi?",
  "Verify {count} selected reports? This publishes them on the public map.": "Beripikahin ang {count} napiling ulat? Ilalathala ang mga ito sa pampublikong mapa.",
  "Reject {count} selected reports? You will enter one shared reason before submitting.": "Tanggihan ang {count} napiling ulat? Maglalagay ka muna ng iisang dahilan para sa lahat bago isumite.",
  "Confirm verification": "Kumpirmahin ang beripikasyon",
  "Continue to rejection": "Magpatuloy sa pagtanggi",
  "No advisories yet.": "Wala pang mga abiso.",
  "n/a": "Wala",
  "Unavailable": "Hindi available",
  "Loading": "Nilo-load",
  "Loading report": "Nilo-load ang ulat",
  "Page": "Pahina",
  "of": "sa",
});

const FILIPINO_TO_ENGLISH = new Map(Object.entries(FILIPINO).map(([english, filipino]) => [filipino, english]));
const originalText = new WeakMap();
const originalAttributes = new WeakMap();
let currentLocale = "en";
let observer;

function dynamicFilipino(source) {
  let match = source.match(/^(\d+) selected$/);
  if (match) return match[1] + " ang napili";
  match = source.match(/^Reports in this view \((\d+)\)$/);
  if (match) return "Mga ulat sa tanawing ito (" + match[1] + ")";
  match = source.match(/^(\d+) flood reports?\. Activate to zoom in\.$/);
  if (match) return match[1] + " ulat ng baha. Piliin upang mag-zoom in.";
  match = source.match(/^(\d+) verified reports? within (\d+) days?$/);
  if (match) return match[1] + " beripikadong ulat sa loob ng " + match[2] + " araw";
  match = source.match(/^Select report in (.+)$/);
  if (match) return "Piliin ang ulat sa barangay na " + match[1];
  match = source.match(/^(\d+) reports?$/);
  if (match) return match[1] + " ulat";
  match = source.match(/^(\d+)–(\d+) of (\d+)$/);
  if (match) return match[1] + "–" + match[2] + " sa " + match[3];
  match = source.match(/^(\d+) of 500 characters( used)?$/);
  if (match) return match[1] + " sa 500 character" + (match[2] ? " ang nagamit" : "");
  match = source.match(/^Expires (.+) \(Manila time\)$/);
  if (match) return "Mag-e-expire sa " + match[1] + " (oras sa Maynila)";
  match = source.match(/^Map data fetched at (.+)\.$/);
  if (match) return "Nakuha ang data ng mapa noong " + match[1] + ".";
  match = source.match(/^Printed (.+)$/);
  if (match) return "Nai-print noong " + match[1];
  match = source.match(/^Last content review: (.+)\. Manual assistive technology review is pending\.$/);
  if (match) return "Huling pagsusuri ng nilalaman: " + match[1] + ". Nakabinbin pa ang manu-manong pagsusuri gamit ang assistive technology.";
  match = source.match(/^Boundary match: (.+?)\. You can change the barangay\.$/);
  if (match) return "Tugma sa hangganan: " + match[1] + ". Maaari mong palitan ang barangay.";
  match = source.match(/^Flood-prone zone: (\d+) or more verified reports within about (\d+) m in (\d+) days$/);
  if (match) return "Lugar na madaling bahain: " + match[1] + " o higit pang beripikadong ulat sa loob ng humigit-kumulang " + match[2] + " m at " + match[3] + " araw";
  match = source.match(/^Most reports in the past 30 days: (.+) \((\d+) reports?\)\.$/);
  if (match) return "Pinakamaraming ulat sa nakaraang 30 araw: " + match[1] + " (" + match[2] + " ulat).";
  match = source.match(/^Month with the most verified reports: (.+) \((\d+) reports?\)\.$/);
  if (match) return "Buwan na may pinakamaraming beripikadong ulat: " + match[1] + " (" + match[2] + " ulat).";
  match = source.match(/^Most reported water depth: (.+) \((\d+) reports?\)\.$/);
  if (match) return "Lalim ng tubig na may pinakamaraming ulat: " + translate(match[1], "fil") + " (" + match[2] + " ulat).";
  match = source.match(/^Flood report in (.+)$/);
  if (match) return "Ulat ng baha sa " + match[1];
  match = source.match(/^(\d+) new reports?$/);
  if (match) return match[1] + " bagong ulat";
  match = source.match(/^(\d+) report selected for rejection\.$/);
  if (match) return "Napili ang " + match[1] + " ulat para tanggihan.";
  match = source.match(/^(\d+) reports selected for rejection\.$/);
  if (match) return "Napili ang " + match[1] + " ulat para tanggihan.";
  match = source.match(/^On this page: (\d+) pending reports? on this page; oldest is (.+) old\.$/);
  if (match) return "Sa pahinang ito: " + match[1] + " nakabinbing ulat; " + filipinoAge(match[2]) + " na ang pinakamatanda.";
  match = source.match(/^(\d+) reports? (verified|rejected)\.$/);
  if (match) return match[1] + " ulat ang " + (match[2] === "verified" ? "beripikado" : "tinanggihan") + ".";
  match = source.match(/^You are about to (verify|reject) (\d+) selected reports?\.?( You will enter a reason next\.)?$/);
  if (match) return (match[1] === "verify" ? "Beripikahin" : "Tanggihan") + " ang " + match[2] + " napiling ulat." +
    (match[3] ? " Maglalagay ka muna ng dahilan." : "");
  match = source.match(/^You are about to permanently delete the (pending|verified|rejected) report from Brgy\. (.+)\.$/);
  if (match) {
    const status = { pending: "nakabinbing", verified: "beripikadong", rejected: "tinanggihang" }[match[1]];
    return "Permanenteng buburahin ang " + status + " ulat mula sa Brgy. " + match[2] + ".";
  }
  match = source.match(/^Before verification, choose what the public can see for (\d+) reports?\.$/);
  if (match) return "Bago beripikahin, piliin kung ano ang makikita ng publiko para sa " + match[1] + " ulat.";
  match = source.match(/^Verify (\d+) selected reports\? This publishes them on the public map\.$/);
  if (match) return "Beripikahin ang " + match[1] + " napiling ulat? Lalabas ang mga ito sa pampublikong mapa.";
  match = source.match(/^Reject (\d+) selected reports\? You will enter one shared reason before submitting\.$/);
  if (match) return "Tanggihan ang " + match[1] + " napiling ulat? Maglalagay ka muna ng iisang dahilan bago isumite.";
  match = source.match(/^Use at least (\d+) characters for your new password\.$/);
  if (match) return "Gumamit ng hindi bababa sa " + match[1] + " character para sa bagong password.";
  return null;
}

function filipinoAge(age) {
  if (age === "under a minute") return "wala pang isang minuto";
  const match = age.match(/^(\d+) (minute|minutes|hour|hours|day|days)$/);
  if (!match) return age;
  const units = { minute: "minuto", minutes: "minuto", hour: "oras", hours: "oras", day: "araw", days: "araw" };
  return match[1] + " " + units[match[2]];
}

export function translate(message, locale = currentLocale, values = {}) {
  const source = String(message);
  const template = locale === "fil" ? (FILIPINO[source] ?? dynamicFilipino(source) ?? source) : (FILIPINO_TO_ENGLISH.get(source) ?? source);
  return template.replace(/\{([a-zA-Z][\w]*)\}/g, (match, name) =>
    hasOwn(values, name) ? String(values[name]) : match);
}

export function depthLabel(depth, locale = currentLocale) {
  const [english] = hasOwn(D, depth) ? D[depth] : D.ankle;
  return translate(english, locale);
}

export function getLocale() { return currentLocale; }

function protectedText(textNode) {
  return textNode.parentElement?.closest("[data-no-translate], input, textarea, [contenteditable='true']");
}

function localizeText(textNode) {
  if (protectedText(textNode)) return;
  const raw = textNode.nodeValue ?? "";
  const content = raw.trim();
  if (!content) return;
  const prior = originalText.get(textNode);
  const english = prior?.output === content ? prior.english : content;
  const translated = translate(english);
  originalText.set(textNode, { english, output: translated });
  if (translated !== content) textNode.nodeValue = raw.replace(content, translated);
}

function localizeElement(element) {
  if (!(element instanceof Element) || element.closest("[data-no-translate]")) return;
  for (const name of ["aria-label", "title", "placeholder", "alt"]) {
    const value = element.getAttribute(name);
    if (value) {
      let prior = originalAttributes.get(element);
      if (!prior) {
        prior = new Map();
        originalAttributes.set(element, prior);
      }
      const saved = prior.get(name);
      const english = saved?.output === value ? saved.english : value;
      const translated = translate(english);
      prior.set(name, { english, output: translated });
      if (translated !== value) element.setAttribute(name, translated);
    }
  }
}

function localizeTree(root) {
  if (root instanceof Text) localizeText(root);
  else if (root instanceof Element) localizeElement(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) localizeText(walker.currentNode);
  if (root instanceof Element && root.querySelectorAll) {
    for (const element of root.querySelectorAll("[aria-label], [title], [placeholder], [alt]")) localizeElement(element);
  }
}

function languageButton() {
  const button = document.querySelector("#language-toggle");
  if (!button) return;
  button.textContent = currentLocale === "en" ? "Filipino" : "English";
  button.setAttribute("aria-pressed", String(currentLocale === "fil"));
}

function applyLocale() {
  document.documentElement.lang = currentLocale;
  document.title = translate("Puerto Princesa Flood Map");
  localizeTree(document.body);
  languageButton();
  document.dispatchEvent(new CustomEvent("ppfm:localechange", { detail: { locale: currentLocale } }));
}

export function initI18n() {
  const button = document.querySelector("#language-toggle");
  button?.addEventListener("click", () => {
    currentLocale = currentLocale === "en" ? "fil" : "en";
    applyLocale();
  });
  observer?.disconnect();
  observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") localizeText(record.target);
      for (const added of record.addedNodes) localizeTree(added);
      if (record.type === "attributes") localizeElement(record.target);
    }
  });
  observer.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true,
    attributeFilter: ["aria-label", "title", "placeholder", "alt"] });
  applyLocale();
}
