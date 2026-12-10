# Analyse locale des exports JSON des journaux Cloudflare de SIGMA TEST (incident 20).
# Lecture seule : ne modifie, n'envoie et n'ecrit rien d'autre que le rapport.
# Le rapport ne contient que des comptages, des noms de champs et des routes ;
# les adresses electroniques et les identifiants longs sont masques.
# Usage (PowerShell, dans le dossier des exports) :
#   powershell -ExecutionPolicy Bypass -File .\analyse-journaux-sigma-test.ps1 -Dossier "C:\...\incident-20"
param([string]$Dossier = ".")

$ErrorActionPreference = "Stop"
$tz = [System.TimeZoneInfo]::FindSystemTimeZoneById("Romance Standard Time")
$sortie = Join-Path $Dossier "rapport-analyse-journaux.txt"
$lignes = New-Object System.Collections.Generic.List[string]
function Ecrire([string]$t) { $script:lignes.Add($t); Write-Host $t }

function Masquer([string]$t) {
  if ($null -eq $t) { return "" }
  $t = $t -replace '[^\s@/"]+@[^\s@/"]+', '<adresse>'
  $t = $t -replace '[0-9a-fA-F-]{16,}', '<id>'
  $t = $t -replace '\?.*$', ''
  return $t
}

function Aplatir($o, [string]$prefixe, [hashtable]$h) {
  if ($null -eq $o) { return }
  if ($o -is [System.Management.Automation.PSCustomObject]) {
    foreach ($p in $o.PSObject.Properties) {
      $nom = if ($prefixe) { "$prefixe.$($p.Name)" } else { $p.Name }
      Aplatir $p.Value $nom $h
    }
  } elseif ($o -is [System.Array]) {
    $i = 0
    foreach ($x in $o) { if ($i -lt 20) { Aplatir $x "$prefixe[]" $h }; $i++ }
  } else {
    if (-not $h.ContainsKey($prefixe)) { $h[$prefixe] = $o }
    else { $h[$prefixe] = "$($h[$prefixe]) | $o" }
  }
}

function LireDate($v) {
  if ($null -eq $v) { return $null }
  $s = "$v".Split('|')[0].Trim()
  $n = 0.0
  if ([double]::TryParse($s, [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$n)) {
    if ($n -gt 1e12) { $d = [DateTimeOffset]::FromUnixTimeMilliseconds([int64]$n) }
    elseif ($n -gt 1e9) { $d = [DateTimeOffset]::FromUnixTimeSeconds([int64]$n) }
    else { return $null }
  } else {
    $d = [DateTimeOffset]::MinValue
    if (-not [DateTimeOffset]::TryParse($s, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::AssumeUniversal, [ref]$d)) { return $null }
  }
  return [System.TimeZoneInfo]::ConvertTime($d, $tz)
}

function Compter([hashtable]$h, [string]$cle) { if ($h.ContainsKey($cle)) { $h[$cle]++ } else { $h[$cle] = 1 } }

# Fenetres utiles a l'incident 20 (heure de Paris)
$fenetres = @(
  @{ Nom = "F1 03-04/12 journee";        Debut = [DateTime]"2026-12-03T00:00:00"; Fin = [DateTime]"2026-12-05T00:00:00" },
  @{ Nom = "F2 06/12 19h-23h";           Debut = [DateTime]"2026-12-06T19:00:00"; Fin = [DateTime]"2026-12-06T23:00:00" },
  @{ Nom = "F3 07/12 4h-10h";            Debut = [DateTime]"2026-12-07T04:00:00"; Fin = [DateTime]"2026-12-07T10:00:00" },
  @{ Nom = "F4 08/12 4h-10h";            Debut = [DateTime]"2026-12-08T04:00:00"; Fin = [DateTime]"2026-12-08T10:00:00" },
  @{ Nom = "F5 08/12 20h-23h (Tester)";  Debut = [DateTime]"2026-12-08T20:00:00"; Fin = [DateTime]"2026-12-08T23:00:00" },
  @{ Nom = "F6 09/12 4h-10h";            Debut = [DateTime]"2026-12-09T04:00:00"; Fin = [DateTime]"2026-12-09T10:00:00" }
)
$motsCles = @("Programm", "Briefing", "r.ponse vide", "anthropic", "/assistant", "/briefing", "/essai", "/partage", "scheduled", "401", "429", "error")

Ecrire "Analyse locale des journaux de SIGMA TEST - $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
Ecrire "Dossier : (masque)"
Ecrire ""

$tous = New-Object System.Collections.Generic.List[object]
$frequenceCles = @{}
foreach ($f in Get-ChildItem -Path $Dossier -Filter *.json | Sort-Object Name) {
  $empreinte = (Get-FileHash $f.FullName -Algorithm SHA256).Hash
  $brut = Get-Content -Raw -Encoding UTF8 $f.FullName
  $donnees = $brut | ConvertFrom-Json
  $evts = @($donnees)
  if ($evts.Count -eq 1 -and -not ($evts[0] -is [System.Array])) {
    foreach ($p in $evts[0].PSObject.Properties) { if ($p.Value -is [System.Array] -and $p.Value.Count -gt 1) { $evts = @($p.Value); break } }
  }
  Ecrire ("Fichier {0} : {1} evenements, {2} octets, SHA-256 {3}" -f $f.Name, $evts.Count, $f.Length, $empreinte)
  foreach ($e in $evts) {
    $h = @{}
    Aplatir $e "" $h
    foreach ($k in $h.Keys) { Compter $frequenceCles $k }
    $tous.Add($h)
  }
}
Ecrire ("Total : {0} evenements" -f $tous.Count)
Ecrire ""
Ecrire "Champs presents (nom : nombre d'evenements), sans aucune valeur :"
foreach ($k in ($frequenceCles.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 60)) { Ecrire ("  {0} : {1}" -f $k.Name, $k.Value) }
Ecrire ""

# Detection des champs utiles
$cles = @($frequenceCles.Keys)
$cleDate = $cles | Where-Object { $_ -match '(?i)timestamp$|eventTimestamp|(^|\.)time$' } | Select-Object -First 1
$cleRoute = $cles | Where-Object { $_ -match '(?i)request\.url$|(^|\.)url$' } | Select-Object -First 1
if (-not $cleRoute) { $cleRoute = $cles | Where-Object { $_ -match '(?i)trigger$|path$' } | Select-Object -First 1 }
$cleId = $cles | Where-Object { $_ -match '(?i)requestId$|rayId$|(^|\.)id$' } | Select-Object -First 1
$cleIssue = $cles | Where-Object { $_ -match '(?i)outcome$|statusCode$|(^|\.)status$' } | Select-Object -First 1
Ecrire "Champs retenus : date = $cleDate ; route = $cleRoute ; identifiant = $cleId ; issue = $cleIssue"
if (-not $cleDate) { Ecrire "ARRET : aucun champ de date reconnu. Envoyer la liste des champs ci-dessus."; $lignes | Set-Content -Encoding UTF8 $sortie; exit }
Ecrire ""

# Doublons
if ($cleId) {
  $ids = @{}
  foreach ($h in $tous) { if ($h.ContainsKey($cleId)) { Compter $ids ("$($h[$cleId])") } }
  $doublons = ($ids.GetEnumerator() | Where-Object { $_.Value -gt 1 }).Count
  Ecrire ("Identifiants distincts : {0} ; identifiants en double : {1}" -f $ids.Count, $doublons)
  Ecrire ""
}

# Par jour (heure de Paris)
$parJour = @{}; $erreursJour = @{}; $sansDate = 0
$routesFenetre = @{}; $motsFenetre = @{}; $nbFenetre = @{}
foreach ($fe in $fenetres) { $routesFenetre[$fe.Nom] = @{}; $motsFenetre[$fe.Nom] = @{}; $nbFenetre[$fe.Nom] = 0 }
$routesTotal = @{}
foreach ($h in $tous) {
  $d = LireDate $h[$cleDate]
  if ($null -eq $d) { $sansDate++; continue }
  $jour = $d.ToString("yyyy-MM-dd")
  Compter $parJour $jour
  $issue = if ($cleIssue) { "$($h[$cleIssue])" } else { "" }
  if ($issue -match '(?i)error|exception|exceeded|canceled|^5\d\d|^4\d\d') { Compter $erreursJour $jour }
  $route = if ($cleRoute) { Masquer ("$($h[$cleRoute])") } else { "?" }
  if ($route -match '://') { try { $route = Masquer(([Uri]$route.Split('|')[0].Trim()).AbsolutePath) } catch { } }
  Compter $routesTotal $route
  $texte = ($h.Values | ForEach-Object { "$_" }) -join " "
  $local = $d.DateTime
  foreach ($fe in $fenetres) {
    if ($local -ge $fe.Debut -and $local -lt $fe.Fin) {
      $nbFenetre[$fe.Nom]++
      Compter $routesFenetre[$fe.Nom] $route
      foreach ($m in $motsCles) { if ($texte -match [Regex]::Escape($m).Replace('\.', '.')) { Compter $motsFenetre[$fe.Nom] $m } }
    }
  }
}
Ecrire "Evenements par jour (heure de Paris) et erreurs :"
foreach ($j in ($parJour.Keys | Sort-Object)) { $er = if ($erreursJour.ContainsKey($j)) { $erreursJour[$j] } else { 0 }; Ecrire ("  {0} : {1} evenements, {2} erreurs" -f $j, $parJour[$j], $er) }
Ecrire ("  Sans date lisible : {0}" -f $sansDate)
Ecrire ""
Ecrire "Routes les plus frequentes (toute la periode) :"
foreach ($r in ($routesTotal.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 30)) { Ecrire ("  {0} : {1}" -f $r.Name, $r.Value) }
Ecrire ""
foreach ($fe in $fenetres) {
  Ecrire ("Fenetre {0} : {1} evenements" -f $fe.Nom, $nbFenetre[$fe.Nom])
  foreach ($r in ($routesFenetre[$fe.Nom].GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 15)) { Ecrire ("    route {0} : {1}" -f $r.Name, $r.Value) }
  foreach ($m in ($motsFenetre[$fe.Nom].GetEnumerator() | Sort-Object Name)) { Ecrire ("    mot-cle {0} : {1}" -f $m.Name, $m.Value) }
}
Ecrire ""
Ecrire "Fin. Ce rapport ne contient que des comptages ; relisez-le avant de le transmettre."
$lignes | Set-Content -Encoding UTF8 $sortie
Write-Host "Rapport ecrit : $sortie"
