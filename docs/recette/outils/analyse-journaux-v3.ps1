# Analyse locale des exports JSON des journaux Cloudflare (incident 20, methode des jours disjoints) - VERSION 3
# Lecture seule : ne modifie rien, n'envoie rien, n'appelle aucun service.
# Seuls fichiers ecrits : le rapport (jamais par-dessus un fichier existant) et, en mode -Test, un dossier temporaire de donnees synthetiques, supprime a la fin.
# Le rapport ne contient que des comptages, des noms de champs, des routes d'une liste blanche, des heures et des codes d'etat.
# Aucun texte de message, aucune adresse, aucun identifiant n'y figure.
# Ecrit pour Windows PowerShell 5.1 (texte ASCII, sans syntaxe propre a PowerShell 7).
#
# Usage :
#   1) Test sur donnees synthetiques, a faire d'abord :
#      powershell -ExecutionPolicy Bypass -File .\analyse-journaux-v2.ps1 -Test
#   2) Analyse reelle : deux dossiers separes et la liste exacte des fichiers attendus :
#      powershell -ExecutionPolicy Bypass -File .\analyse-journaux-v2.ps1 `
#        -DossierTest "C:\...\sigma-test" -FichiersTest "a.json","b.json","c.json","d.json" `
#        -DossierProd "C:\...\production" -FichiersProd "prod-2026-12-06.json","prod-2026-12-10.json" `
#        -FichiersExclus "prod-2026-12-10-partiel.json" -Attendus "prod-2026-12-06.json=432;prod-2026-12-10.json=711" `
#        -Sortie "C:\...\rapport-analyse-journaux-v2.txt"
param(
  [string]$DossierTest = "",
  [string[]]$FichiersTest = @(),
  [string]$DossierProd = "",
  [string[]]$FichiersProd = @(),
  [string[]]$FichiersExclus = @(),
  [string]$Attendus = "",
  [string]$Sortie = "",
  [switch]$Test
)

$ErrorActionPreference = "Stop"
$tz = [System.TimeZoneInfo]::FindSystemTimeZoneById("Romance Standard Time")
$Inv = [System.Globalization.CultureInfo]::InvariantCulture

# Liste blanche des routes de SIGMA (production et essai). Toute autre route devient <autre>.
$RoutesAutorisees = @("/actualites","/actualites/sources","/alertes","/alertes/historique","/analytique","/analytique/historique","/analytique/pdf","/assistant","/briefing","/comptes","/config","/connexion","/conso","/deconnexion","/essai","/essai/etat","/essai/export","/essai/jeu-ancien","/idees","/journal","/mails","/partage","/photos","/preferences","/progbat","/session","/suivi","/suivi/historique","/taches","/voix","/urgence","/controle-l0")

# Motifs de messages : comptes seulement, jamais affiches.
$Motifs = [ordered]@{
  "programme_du_matin"    = "Programm.\s*:"
  "redaction_par_regles"  = "par r.gles"
  "cle_api_refusee"       = "Cl. d.API refus"
  "limite_debit_api"      = "Limite de d.bit"
  "api_injoignable"       = "API injoignable"
  "erreur_api"            = "Erreur de l.API"
  "erreur_inattendue"     = "Erreur inattendue"
  "sigma_test_arrete"     = "SIGMA TEST arr.t"
  "adresse_non_autorisee" = "Adresse non autoris"
  "jeton_google_refuse"   = "Jeton Google refus"
}

# Champs candidats, du plus fiable au moins fiable. Le rapport indique, pour chaque role, le champ effectivement utilise et sa frequence.
$Candidats = [ordered]@{
  date    = @("timestamp", "`$metadata.timestamp", "`$workers.eventTimestamp")
  id      = @("`$metadata.id", "id")
  type    = @("`$metadata.type", "type")
  evt     = @("`$workers.eventType", "eventType")
  chemin  = @("`$workers.event.request.path", "`$workers.event.request.url", "`$metadata.url", "`$metadata.trigger", "url", "trigger")
  methode = @("`$workers.event.request.method", "method")
  statut  = @("`$workers.event.response.status", "`$metadata.statusCode", "statusCode")
  issue   = @("`$workers.outcome", "outcome")
  niveau  = @("`$metadata.level", "level")
  script  = @("`$workers.scriptName", "`$metadata.service", "scriptName")
  message = @("`$metadata.message", "message", "source.message", "`$metadata.error", "error")
}
$UsageChamps = @{}
$Exclus = New-Object System.Collections.Generic.List[object]

function Plus([hashtable]$h, [string]$k, [int]$n = 1) { if ($h.ContainsKey($k)) { $h[$k] += $n } else { $h[$k] = $n } }
function Lire($h, [string]$k) { if ($null -ne $h -and $h.ContainsKey($k)) { return $h[$k] } else { return 0 } }

function Aplatir($o, [string]$prefixe, [hashtable]$h) {
  if ($null -eq $o) { return }
  if ($o -is [string] -or $o -is [ValueType]) {
    if (-not $h.ContainsKey($prefixe)) { $h[$prefixe] = "$o" } else { $h[$prefixe] = $h[$prefixe] + " | " + "$o" }
  } elseif ($o -is [System.Collections.IDictionary]) {
    foreach ($k in $o.Keys) { $nom = if ($prefixe) { "$prefixe.$k" } else { "$k" }; Aplatir $o[$k] $nom $h }
  } elseif ($o -is [System.Management.Automation.PSCustomObject]) {
    foreach ($p in $o.PSObject.Properties) { $nom = if ($prefixe) { "$prefixe.$($p.Name)" } else { $p.Name }; Aplatir $p.Value $nom $h }
  } elseif ($o -is [System.Collections.IEnumerable]) {
    $i = 0
    foreach ($x in $o) { if ($i -lt 50) { Aplatir $x "$prefixe[]" $h }; $i++ }
  } else {
    if (-not $h.ContainsKey($prefixe)) { $h[$prefixe] = "$o" }
  }
}

# Lecture JSON : ConvertFrom-Json, puis, si le fichier depasse la limite de Windows PowerShell 5.1, le lecteur .NET avec une limite elevee.
function LireJson([string]$brut) {
  try { return ConvertFrom-Json -InputObject $brut }
  catch {
    Add-Type -AssemblyName System.Web.Extensions
    $js = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $js.MaxJsonLength = [int]::MaxValue
    $js.RecursionLimit = 200
    return $js.DeserializeObject($brut)
  }
}

function Champ([hashtable]$h, [string]$role) {
  foreach ($c in $Candidats[$role]) {
    if ($h.ContainsKey($c) -and $h[$c] -ne "") { Plus $script:UsageChamps "$role <- $c"; return $h[$c] }
  }
  return $null
}

function LireDate($v) {
  if ($null -eq $v) { return $null }
  $s = ("$v".Split('|')[0]).Trim()
  $n = 0.0
  if ([double]::TryParse($s, [System.Globalization.NumberStyles]::Float, $Inv, [ref]$n)) {
    if ($n -gt 1e12) { return [DateTimeOffset]::FromUnixTimeMilliseconds([int64]$n) }
    if ($n -gt 1e9) { return [DateTimeOffset]::FromUnixTimeSeconds([int64]$n) }
    return $null
  }
  $d = [DateTimeOffset]::MinValue
  if ([DateTimeOffset]::TryParse($s, $Inv, [System.Globalization.DateTimeStyles]::AssumeUniversal, [ref]$d)) { return $d }
  return $null
}

function Paris($d) { return [System.TimeZoneInfo]::ConvertTime($d, $tz) }

function Route([string]$v) {
  if (-not $v) { return "<sans route>" }
  $s = ($v.Split('|')[0]).Trim()
  if ($s -match '^[A-Z]+\s+(\S+)') { $s = $Matches[1] }
  if ($s -match '://') { try { $s = ([Uri]$s).AbsolutePath } catch { return "<autre>" } }
  $s = ($s -split '\?')[0]
  if ($s -eq "/" -or $s -match '\.(html|js|css|png|svg|ico|json|webmanifest)$') { return "<page ou fichier>" }
  if ($RoutesAutorisees -contains $s) { return $s }
  if ($s -match '^/agenda(/|$)') { return "/agenda/<...>" }
  return "<autre>"
}

function ChargerDossier([string]$dossier, [string[]]$noms, [string]$env) {
  $res = New-Object System.Collections.Generic.List[object]
  $fichiers = New-Object System.Collections.Generic.List[object]
  foreach ($nom in $noms) {
    $chemin = Join-Path $dossier $nom
    if (-not (Test-Path -LiteralPath $chemin -PathType Leaf)) { throw "Fichier attendu absent ($env) : $nom" }
    $f = Get-Item -LiteralPath $chemin
    $brut = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
    $donnees = LireJson $brut
    $evts = @($donnees)
    if ($evts.Count -eq 1 -and $evts[0] -is [System.Management.Automation.PSCustomObject]) {
      foreach ($p in $evts[0].PSObject.Properties) { if ($p.Value -is [System.Array]) { $evts = @($p.Value); break } }
    } elseif ($evts.Count -eq 1 -and $evts[0] -is [System.Collections.IDictionary]) {
      foreach ($k in $evts[0].Keys) { $v = $evts[0][$k]; if ($v -is [System.Collections.IList] -and -not ($v -is [string])) { $evts = @($v); break } }
    }
    $minD = $null; $maxD = $null; $n = 0
    foreach ($e in $evts) {
      $h = @{}
      Aplatir $e "" $h
      $h["__env"] = $env
      $idEvt = Champ $h "id"
      if (-not $idEvt) {
        $json = ConvertTo-Json -InputObject $e -Compress -Depth 20
        $sha = [System.Security.Cryptography.SHA256]::Create()
        $idEvt = "h:" + [BitConverter]::ToString($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($json))).Replace("-", "")
      }
      $h["__cle"] = $idEvt
      $d = LireDate (Champ $h "date")
      $h["__date"] = $d
      if ($d) { if ((-not $minD) -or $d -lt $minD) { $minD = $d }; if ((-not $maxD) -or $d -gt $maxD) { $maxD = $d } }
      $res.Add($h); $n++
    }
    $fichiers.Add(@{ Nom = $f.Name; Taille = $f.Length; Sha = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash; N = $n; Min = $minD; Max = $maxD })
  }
  return @{ Evenements = $res; Fichiers = $fichiers }
}

function Analyser($evenements) {
  $r = @{ Total = 0; SansDate = 0; Doublons = 0; Requetes = 0; Journaux = 0; Cron = 0; Erreurs = 0; ScriptsInattendus = 0
          ParJourUtc = @{}; ParJourParis = @{}; Routes = @{}; MotifsParJourUtc = @{}; Champs = @{}
          ListeErreurs = New-Object System.Collections.Generic.List[object] }
  $vus = @{}
  foreach ($h in $evenements) {
    $r.Total++
    foreach ($k in $h.Keys) { if ($k -notlike "__*") { Plus $r.Champs $k } }
    if ($vus.ContainsKey($h["__cle"])) { $r.Doublons++; continue }
    $vus[$h["__cle"]] = 1
    $d = $h["__date"]
    if (-not $d) { $r.SansDate++; continue }
    $jourUtc = $d.UtcDateTime.ToString("yyyy-MM-dd")
    Plus $r.ParJourParis ((Paris $d).ToString("yyyy-MM-dd"))
    $type = "$(Champ $h 'type')"; $evt = "$(Champ $h 'evt')"; $chemin = "$(Champ $h 'chemin')"
    $methode = "$(Champ $h 'methode')"; $statut = "$(Champ $h 'statut')"; $issue = "$(Champ $h 'issue')"; $niveau = "$(Champ $h 'niveau')"
    $msg = "$(Champ $h 'message')"
    # Invocation (requete ou cron) : d'apres le type d'evenement quand il existe ; sinon d'apres la presence d'un type de declenchement ou d'un statut.
    $estInvocation = $false
    if ($type -ne "") { $estInvocation = ($type -match '(?i)event') } else { $estInvocation = ($evt -ne "") -or ($statut -ne "") }
    $estCron = $estInvocation -and (($evt -match '(?i)sched|cron') -or ($chemin -match '^(\S+\s){4}\S+$'))
    $estRequete = $estInvocation -and (-not $estCron)
    if (-not $r.ParJourUtc.ContainsKey($jourUtc)) { $r.ParJourUtc[$jourUtc] = @{}; $r.MotifsParJourUtc[$jourUtc] = @{} }
    $j = $r.ParJourUtc[$jourUtc]
    Plus $j "evenements"
    $route = "<ligne de journal>"
    if ($estCron) { $r.Cron++; Plus $j "cron"; $route = "<cron>"; Plus $r.Routes $route }
    elseif ($estRequete) {
      $r.Requetes++; Plus $j "requetes"
      $route = Route $chemin
      Plus $r.Routes $route
      if ($methode -ne "OPTIONS") {
        if ($route -eq "/assistant") { Plus $j "tentative_assistant" }
        if ($route -eq "/briefing") { Plus $j "tentative_briefing" }
        if ($route -eq "/analytique/pdf" -or $route -eq "/analytique") { Plus $j "tentative_analytique" }
      }
    } else { $r.Journaux++; Plus $j "lignes_de_journal" }
    foreach ($m in $Motifs.Keys) { if ($msg -match $Motifs[$m]) { Plus $r.MotifsParJourUtc[$jourUtc] $m } }
    $sc = 0; [void][int]::TryParse(($statut.Split('|')[0]).Trim(), [ref]$sc)
    $estErreur = ($issue -ne "" -and $issue -notmatch '(?i)^ok') -or ($sc -ge 500) -or ($niveau -match '(?i)^error')
    if ($estErreur) {
      $r.Erreurs++; Plus $j "erreurs"
      $classe = ""; if ($msg -match '\b([A-Z][A-Za-z]{2,40}(Error|Exception))\b') { $classe = $Matches[1] }
      $motif = ""; foreach ($m in $Motifs.Keys) { if ($msg -match $Motifs[$m]) { $motif = $m; break } }
      $genre = "ligne de journal"; if ($estCron) { $genre = "cron" } elseif ($estRequete) { $genre = "requete" }
      $r.ListeErreurs.Add(@{ Utc = $d.UtcDateTime.ToString("yyyy-MM-dd HH:mm:ss"); Paris = (Paris $d).ToString("yyyy-MM-dd HH:mm:ss"); Genre = $genre; Route = $route; Statut = $sc; Issue = ($issue -replace '[^A-Za-z_]', ''); Classe = $classe; Motif = $motif })
    }
    $s = "$(Champ $h 'script')"
    if ($s -ne "") {
      if (($h["__env"] -eq "TEST" -and $s -notmatch '^sigma-test') -or ($h["__env"] -eq "PROD" -and $s -notmatch '^assistant-dashboard-travail')) { $r.ScriptsInattendus++ }
    }
  }
  return $r
}

function Rapport($test, $prod, [string]$attendus) {
  $L = New-Object System.Collections.Generic.List[string]
  $L.Add("RAPPORT D'ANALYSE LOCALE - JOURNAUX CLOUDFLARE - VERSION 2")
  $L.Add("Genere le $(Get-Date -Format 'yyyy-MM-dd HH:mm') (heure du poste). Comptages seulement : aucun contenu de message, aucune adresse, aucun identifiant.")
  $L.Add("Jours compares en UTC, comme la console Anthropic ; heures de Paris indiquees a cote.")
  $L.Add("")
  $res = @{}
  foreach ($bloc in @(@{ Nom = "SIGMA-TEST"; Ch = $test; Env = "TEST" }, @{ Nom = "SIGMA-PROD"; Ch = $prod; Env = "PROD" })) {
    $L.Add("=== Fichiers $($bloc.Nom) ===")
    foreach ($f in $bloc.Ch.Fichiers) {
      $L.Add(("  {0} : {1} evenements ; {2} octets ; SHA-256 {3}" -f $f.Nom, $f.N, $f.Taille, $f.Sha))
      if ($f.Min) {
        $L.Add(("     premier : {0} UTC ({1} Paris) ; dernier : {2} UTC ({3} Paris)" -f $f.Min.UtcDateTime.ToString('yyyy-MM-dd HH:mm'), (Paris $f.Min).ToString('yyyy-MM-dd HH:mm'), $f.Max.UtcDateTime.ToString('yyyy-MM-dd HH:mm'), (Paris $f.Max).ToString('yyyy-MM-dd HH:mm')))
        $jourDernier = $f.Max.UtcDateTime.Date
        if ($f.Max.UtcDateTime -lt $jourDernier.AddHours(23)) { $L.Add(("     EXPORT PROBABLEMENT PARTIEL : dernier evenement le {0} UTC, avant 23 h UTC." -f $f.Max.UtcDateTime.ToString('yyyy-MM-dd HH:mm'))) }
      } else { $L.Add("     aucune date lisible") }
      foreach ($a in $attendus.Split(';')) {
        if ($a -match '^(.+)=(\d+)$' -and $Matches[1].Trim() -eq $f.Nom) {
          $att = [int]$Matches[2]
          $etat = if ($att -eq $f.N) { "CONFORME" } else { "ECART de " + ($f.N - $att) }
          $L.Add(("     compteur Cloudflare annonce : {0} ; contenu du fichier : {1} ; {2}" -f $att, $f.N, $etat))
        }
      }
    }
    $L.Add("")
    $res[$bloc.Env] = Analyser $bloc.Ch.Evenements
  }
  $L.Add("=== Fichiers exclus des comptages (exports partiels) ===")
  if ($script:Exclus.Count -eq 0) { $L.Add("  aucun") }
  foreach ($x in $script:Exclus) { $L.Add(("  {0} : {1} octets ; SHA-256 {2} ; EXCLU, jamais compte" -f $x.Nom, $x.Taille, $x.Sha)) }
  $L.Add("")
  $rt = $res["TEST"]; $rp = $res["PROD"]
  foreach ($bloc in @(@{ Nom = "SIGMA-TEST"; R = $rt }, @{ Nom = "SIGMA-PROD"; R = $rp })) {
    $r = $bloc.R
    $L.Add("=== Synthese $($bloc.Nom) ===")
    $L.Add(("  evenements {0} ; doublons ecartes {1} ; sans date {2} ; requetes {3} ; cron {4} ; lignes de journal {5} ; erreurs {6} ; Worker inattendu {7}" -f $r.Total, $r.Doublons, $r.SansDate, $r.Requetes, $r.Cron, $r.Journaux, $r.Erreurs, $r.ScriptsInattendus))
    foreach ($jr in ($r.ParJourUtc.Keys | Sort-Object)) {
      $x = $r.ParJourUtc[$jr]
      $L.Add(("  {0} UTC : evenements {1} ; requetes {2} ; cron {3} ; tentatives assistant {4} ; briefing {5} ; analytique {6} ; erreurs {7}" -f $jr, (Lire $x "evenements"), (Lire $x "requetes"), (Lire $x "cron"), (Lire $x "tentative_assistant"), (Lire $x "tentative_briefing"), (Lire $x "tentative_analytique"), (Lire $x "erreurs")))
      $mo = $r.MotifsParJourUtc[$jr]
      if ($mo.Count -gt 0) { $L.Add("     motifs : " + (($mo.Keys | Sort-Object | ForEach-Object { "$_=$($mo[$_])" }) -join " ; ")) }
    }
    $L.Add("  Par jour de Paris : " + (($r.ParJourParis.Keys | Sort-Object | ForEach-Object { "$_=$($r.ParJourParis[$_])" }) -join " ; "))
    $L.Add("  Routes (liste blanche) : " + (($r.Routes.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { "$($_.Name)=$($_.Value)" }) -join " ; "))
    $L.Add("")
  }
  $L.Add("=== Tableau des jours disjoints (jours UTC) ===")
  $L.Add("  Jour       | Env  | requetes | cron | tent. assistant | tent. briefing | redac. par regles | echecs API | erreurs")
  foreach ($jour in @("2026-12-06", "2026-12-10")) {
    foreach ($bloc in @(@{ Nom = "TEST"; R = $rt }, @{ Nom = "PROD"; R = $rp })) {
      $x = $bloc.R.ParJourUtc[$jour]; $mo = $bloc.R.MotifsParJourUtc[$jour]
      $api = (Lire $mo "cle_api_refusee") + (Lire $mo "limite_debit_api") + (Lire $mo "api_injoignable") + (Lire $mo "erreur_api")
      $L.Add(("  {0} | {1} | {2,8} | {3,4} | {4,15} | {5,14} | {6,17} | {7,10} | {8}" -f $jour, $bloc.Nom, (Lire $x "requetes"), (Lire $x "cron"), (Lire $x "tentative_assistant"), (Lire $x "tentative_briefing"), (Lire $mo "redaction_par_regles"), $api, (Lire $x "erreurs")))
    }
  }
  $L.Add("  Cron = declenchement programme (il n'appelle l'IA que si le programme est actif).")
  $L.Add("  Tentatives = requetes susceptibles d'appeler l'IA ; 'redaction par regles' et 'echecs API' = echecs constates.")
  $L.Add("  Appels CONFIRMES : non determinables par ces journaux ; ils se lisent dans la console Anthropic (unites par cle et par heure UTC).")
  $L.Add("  Seuls les fichiers complets sont comptes ; les exports partiels sont listes a part et exclus.")
  $L.Add("  Rappel : la concordance des jours disjoints est un indice fort, pas une preuve certaine si les journaux sont incomplets ou si un autre programme utilise ces cles.")
  $L.Add("")
  $L.Add("=== Erreurs de SIGMA-PROD (sans aucun contenu) ===")
  if ($rp.ListeErreurs.Count -eq 0) { $L.Add("  aucune") }
  foreach ($e in $rp.ListeErreurs) { $L.Add(("  {0} UTC ({1} Paris) ; {2} ; route {3} ; statut {4} ; issue {5} ; classe {6} ; motif {7}" -f $e.Utc, $e.Paris, $e.Genre, $e.Route, $e.Statut, $e.Issue, $e.Classe, $e.Motif)) }
  $L.Add("")
  $L.Add("=== Champs utilises (role <- champ : nombre de lectures) ===")
  foreach ($u in ($script:UsageChamps.GetEnumerator() | Sort-Object Name)) { $L.Add(("  {0} : {1}" -f $u.Name, $u.Value)) }
  $L.Add("=== Champs presents (noms seulement, 40 plus frequents) ===")
  foreach ($bloc in @(@{ Nom = "TEST"; R = $rt }, @{ Nom = "PROD"; R = $rp })) {
    $noms = $bloc.R.Champs.GetEnumerator() | Where-Object { $_.Name -match '^[A-Za-z0-9_$.\[\]]{1,60}$' } | Sort-Object Value -Descending | Select-Object -First 40 | ForEach-Object { "$($_.Name)=$($_.Value)" }
    $L.Add("  $($bloc.Nom) : " + ($noms -join " ; "))
  }
  $L.Add("")
  $L.Add("Fin du rapport. Relire avant toute transmission.")
  return @{ Lignes = $L; RT = $rt; RP = $rp }
}

# Controle de sortie : bloque le rapport s'il contient une adresse, un lien, un debut de cle ou une longue chaine opaque.
function ControleSortie($lignes) {
  $suspects = New-Object System.Collections.Generic.List[string]
  $n = 0
  foreach ($l in $lignes) {
    $n++
    if ($l -match '@') { $suspects.Add("ligne $n : caractere @") }
    if ($l -match '(?i)https?://|www\.') { $suspects.Add("ligne $n : lien") }
    if ($l -match '(?i)sk-ant|api[_-]?key|bearer') { $suspects.Add("ligne $n : motif de cle") }
    $sansEmpreintes = $l -replace 'SHA-256 [0-9A-F]{64}', ''
    if ($sansEmpreintes -match '[A-Za-z0-9+/_=-]{32,}') { $suspects.Add("ligne $n : chaine opaque longue") }
  }
  return $suspects
}

function EcrireRapport([string]$chemin, $lignes) {
  if (Test-Path -LiteralPath $chemin) { throw "Le rapport existe deja, il n'est jamais ecrase : $chemin. Choisir un autre nom avec -Sortie." }
  $suspects = ControleSortie $lignes
  if ($suspects.Count -gt 0) { throw ("Rapport BLOQUE par le controle de sortie (rien n'est ecrit) : " + ($suspects -join " ; ")) }
  [System.IO.File]::WriteAllLines($chemin, [string[]]$lignes, (New-Object System.Text.UTF8Encoding($false)))
}

function EcrireJson([string]$chemin, $objets) { [System.IO.File]::WriteAllText($chemin, (ConvertTo-Json -InputObject @($objets) -Depth 20), (New-Object System.Text.UTF8Encoding($false))) }

function EvtSynthetique([string]$id, [string]$iso, [string]$script, [string]$type, [string]$evt, [string]$chemin, [string]$methode, [int]$statut, [string]$issue, [string]$niveau, [string]$message) {
  $md = New-Object PSObject -Property ([ordered]@{ id = $id; type = $type; level = $niveau; message = $message })
  $wk = $null
  if ($type -eq "cf-worker-event") {
    $req = New-Object PSObject -Property ([ordered]@{ path = $chemin; method = $methode })
    $rep = New-Object PSObject -Property ([ordered]@{ status = $statut })
    $ev = New-Object PSObject -Property ([ordered]@{ request = $req; response = $rep })
    $wk = New-Object PSObject -Property ([ordered]@{ scriptName = $script; eventType = $evt; outcome = $issue; event = $ev })
  } else { $wk = New-Object PSObject -Property ([ordered]@{ scriptName = $script }) }
  $o = New-Object PSObject
  $o | Add-Member -NotePropertyName "timestamp" -NotePropertyValue ([DateTimeOffset]::Parse($iso, $Inv).ToUnixTimeMilliseconds())
  $o | Add-Member -NotePropertyName '$metadata' -NotePropertyValue $md
  $o | Add-Member -NotePropertyName '$workers' -NotePropertyValue $wk
  return $o
}

if ($Test) {
  $base = Join-Path ([System.IO.Path]::GetTempPath()) ("sigma-synthetique-" + [Guid]::NewGuid().ToString("N").Substring(0, 8))
  $dt = Join-Path $base "sigma-test"; $dp = Join-Path $base "production"
  New-Item -ItemType Directory -Path $dt | Out-Null
  New-Item -ItemType Directory -Path $dp | Out-Null
  $t = @(
    (EvtSynthetique "t1" "2026-12-06T19:05:00Z" "sigma-test" "cf-worker-event" "fetch" "/assistant" "POST" 200 "ok" "info" ""),
    (EvtSynthetique "t2" "2026-12-06T19:06:00Z" "sigma-test" "cf-worker-event" "fetch" "/briefing" "GET" 200 "ok" "info" ""),
    (EvtSynthetique "t3" "2026-12-06T19:06:01Z" "sigma-test" "cf-worker" "" "" "" 0 "" "error" "Briefing : redaction par regles - test@example.com"),
    (EvtSynthetique "t4" "2026-12-06T23:30:00Z" "sigma-test" "cf-worker-event" "fetch" "/secret/zone?mail=a@b.c" "GET" 200 "ok" "info" ""),
    (EvtSynthetique "t4" "2026-12-06T23:30:00Z" "sigma-test" "cf-worker-event" "fetch" "/secret/zone?mail=a@b.c" "GET" 200 "ok" "info" "")
  )
  $p = @(
    (EvtSynthetique "p1" "2026-12-10T05:00:00Z" "assistant-dashboard-travail" "cf-worker-event" "scheduled" "*/5 3-8 * * *" "" 0 "ok" "info" ""),
    (EvtSynthetique "p2" "2026-12-10T09:00:00Z" "assistant-dashboard-travail" "cf-worker-event" "fetch" "/assistant" "POST" 200 "ok" "info" ""),
    (EvtSynthetique "p3" "2026-12-10T14:30:00Z" "assistant-dashboard-travail" "cf-worker-event" "fetch" "/assistant" "POST" 500 "exception" "error" "TypeError: x is undefined (personne@example.com)"),
    (EvtSynthetique "p4" "2026-12-10T14:30:01Z" "assistant-dashboard-travail" "cf-worker" "" "" "" 0 "" "error" "Erreur de l'API : 429 limite")
  )
  EcrireJson (Join-Path $dt "test-2026-12-06.json") $t
  EcrireJson (Join-Path $dp "prod-2026-12-10.json") $p
  $res = Rapport (ChargerDossier $dt @("test-2026-12-06.json") "TEST") (ChargerDossier $dp @("prod-2026-12-10.json") "PROD") "prod-2026-12-10.json=4"
  $sortieTest = Join-Path $base "rapport-synthetique.txt"
  EcrireRapport $sortieTest $res.Lignes
  $ecraseRefuse = $false
  try { EcrireRapport $sortieTest $res.Lignes } catch { $ecraseRefuse = $true }
  $res.Lignes | ForEach-Object { Write-Host $_ }
  $echecs = New-Object System.Collections.Generic.List[string]
  if ($res.RT.Doublons -ne 1) { $echecs.Add("doublons TEST : attendu 1, obtenu $($res.RT.Doublons)") }
  if ((Lire $res.RT.ParJourUtc["2026-12-06"] "tentative_assistant") -ne 1) { $echecs.Add("tentative assistant TEST du 06") }
  if ((Lire $res.RT.MotifsParJourUtc["2026-12-06"] "redaction_par_regles") -ne 1) { $echecs.Add("redaction par regles TEST du 06") }
  if ((Lire $res.RT.ParJourUtc["2026-12-06"] "requetes") -ne 3) { $echecs.Add("requetes TEST du 06 : attendu 3") }
  if ((Lire $res.RP.ParJourUtc["2026-12-10"] "cron") -ne 1) { $echecs.Add("cron PROD du 10") }
  if ((Lire $res.RP.ParJourUtc["2026-12-10"] "tentative_assistant") -ne 2) { $echecs.Add("tentatives assistant PROD du 10") }
  if ((Lire $res.RP.MotifsParJourUtc["2026-12-10"] "erreur_api") -ne 1) { $echecs.Add("echec API PROD du 10") }
  if ($res.RP.ListeErreurs.Count -ne 2) { $echecs.Add("erreurs PROD : attendu 2, obtenu $($res.RP.ListeErreurs.Count)") }
  if (-not $ecraseRefuse) { $echecs.Add("le rapport existant a ete ecrase") }
  $texte = $res.Lignes -join "`n"
  if ($texte -match '@') { $echecs.Add("une adresse apparait dans le rapport") }
  if ($texte -match '/secret|mail=') { $echecs.Add("une route hors liste blanche apparait") }
  if ($texte -match 'x is undefined|429 limite|personne|regles - ') { $echecs.Add("un texte de message apparait") }
  if ($texte -notmatch 'TypeError') { $echecs.Add("classe d'erreur non reconnue") }
  if ($texte -notmatch 'EXPORT PROBABLEMENT PARTIEL') { $echecs.Add("export partiel non signale") }
  $bloque = $false
  try { EcrireRapport (Join-Path $base "rapport-piege.txt") @("ligne avec personne@example.com") } catch { $bloque = $true }
  if (-not $bloque) { $echecs.Add("le controle de sortie n'a pas bloque une adresse") }
  if (Test-Path -LiteralPath (Join-Path $base "rapport-piege.txt")) { $echecs.Add("un rapport bloque a ete ecrit") }
  if ($texte -notmatch 'CONFORME') { $echecs.Add("comparaison au compteur Cloudflare absente") }
  Remove-Item -Recurse -Force -LiteralPath $base
  Write-Host ""
  if ($echecs.Count -eq 0) { Write-Host "TEST SYNTHETIQUE REUSSI (dossier temporaire supprime)." }
  else { Write-Host "TEST SYNTHETIQUE EN ECHEC :"; $echecs | ForEach-Object { Write-Host "  - $_" } }
  return
}

if (-not $DossierTest -or -not $DossierProd -or $FichiersTest.Count -eq 0 -or $FichiersProd.Count -eq 0 -or -not $Sortie) {
  Write-Host "Indiquer -DossierTest et -FichiersTest, -DossierProd et -FichiersProd (liste exacte des fichiers), et -Sortie (nouveau fichier). Ou -Test."
  return
}
if ((Resolve-Path -LiteralPath $DossierTest).Path -eq (Resolve-Path -LiteralPath $DossierProd).Path) { throw "Les dossiers TEST et PROD doivent etre distincts." }
foreach ($n in $FichiersTest) { if ($FichiersProd -contains $n) { throw "Un meme nom de fichier figure dans TEST et PROD : $n" } }
foreach ($n in $FichiersExclus) {
  if (($FichiersProd -contains $n) -or ($FichiersTest -contains $n)) { throw "Un fichier exclu figure aussi dans les fichiers comptes : $n" }
  $c = Join-Path $DossierProd $n; if (-not (Test-Path -LiteralPath $c)) { $c = Join-Path $DossierTest $n }
  if (-not (Test-Path -LiteralPath $c -PathType Leaf)) { throw "Fichier exclu introuvable : $n" }
  $fi = Get-Item -LiteralPath $c
  $Exclus.Add(@{ Nom = $fi.Name; Taille = $fi.Length; Sha = (Get-FileHash -LiteralPath $fi.FullName -Algorithm SHA256).Hash })
}
$res = Rapport (ChargerDossier $DossierTest $FichiersTest "TEST") (ChargerDossier $DossierProd $FichiersProd "PROD") $Attendus
EcrireRapport $Sortie $res.Lignes
$res.Lignes | ForEach-Object { Write-Host $_ }
Write-Host ""
Write-Host "Rapport ecrit : $Sortie"
