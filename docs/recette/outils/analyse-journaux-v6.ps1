# Analyse locale des exports JSON des journaux Cloudflare (incident 20, methode des jours disjoints) - VERSION 6
# Lecture seule : ne modifie rien, n'envoie rien, n'appelle aucun service.
# Seuls fichiers ecrits : le rapport (creation exclusive, jamais par-dessus un fichier existant) et, en mode -Test,
# un dossier temporaire de donnees synthetiques, cree par le programme, marque d'un jeton, et supprime a la fin
# seulement si la marque est presente et identique (jamais un dossier que le programme n'a pas cree).
# Chemins acceptes : lecteur local fixe uniquement ; refus des chemins reseau, des lecteurs alias (subst),
# des noms courts, des liens symboliques et des jonctions (dossier, parents et fichiers).
# Le rapport ne restitue QUE des libelles canoniques fixes (routes, roles, motifs, issues, classes d'erreur, libelles de fichiers),
# des nombres, des dates et des empreintes. Aucun nom de fichier reel, aucun nom de champ dynamique, aucun texte de message.
# Ecrit pour Windows PowerShell 5.1 (texte ASCII, sans syntaxe propre a PowerShell 7).
#
# Usage :
#   1) Test sur donnees synthetiques, a faire d'abord (code de sortie 0 = reussi, 1 = echec) :
#      powershell -ExecutionPolicy Bypass -File .\analyse-journaux-v6.ps1 -Test
#   2) Analyse reelle (exactement 4 fichiers TEST et 2 fichiers PROD ; jours PROD imposes 2026-12-06 et 2026-12-10,
#      compteurs imposes 432 et 711 ; exclusion de l'export partiel obligatoire ; code 0 = rapport ecrit, 2 = arret) :
#      powershell -ExecutionPolicy Bypass -File .\analyse-journaux-v6.ps1 `
#        -DossierTest "C:\...\sigma-test" -FichiersTest "t1.json","t2.json","t3.json","t4.json" `
#        -PeriodesTest "2026-12-03/2026-12-04","2026-12-05/2026-12-06","2026-12-07/2026-12-08","2026-12-09/2026-12-10" -FuseauPeriodesTest Paris `
#        -DossierProd "C:\...\production" -FichiersProd "p06.json","p10.json" -JoursProd "2026-12-06","2026-12-10" `
#        -AttendusProd 432,711 -FichiersExclus "p10-partiel.json" -Sortie "C:\...\rapport-v6.txt"
param(
  [string]$DossierTest = "",
  [string[]]$FichiersTest = @(),
  [string]$DossierProd = "",
  [string[]]$FichiersProd = @(),
  [string[]]$JoursProd = @(),
  [string[]]$PeriodesTest = @(),
  [ValidateSet("UTC", "Paris")][string]$FuseauPeriodesTest = "UTC",
  [int[]]$AttendusProd = @(),
  [string[]]$FichiersExclus = @(),
  [string]$Sortie = "",
  [switch]$Test
)

$ErrorActionPreference = "Stop"
$tz = [System.TimeZoneInfo]::FindSystemTimeZoneById("Romance Standard Time")
$Inv = [System.Globalization.CultureInfo]::InvariantCulture
$WorkerTest = "sigma-test"
$WorkerProd = "assistant-dashboard-travail"
$JoursProdImposes = @("2026-12-06", "2026-12-10")
$AttendusProdImposes = @(432, 711)
$MotifsApi = @("cle_api_refusee", "limite_debit_api", "api_injoignable", "erreur_api")

# --- Listes blanches : seuls ces libelles peuvent apparaitre dans le rapport ---
$RoutesAutorisees = @("/actualites","/actualites/sources","/alertes","/alertes/historique","/analytique","/analytique/historique","/analytique/pdf","/assistant","/briefing","/comptes","/config","/connexion","/conso","/deconnexion","/essai","/essai/etat","/essai/export","/essai/jeu-ancien","/idees","/journal","/mails","/partage","/photos","/preferences","/progbat","/session","/suivi","/suivi/historique","/taches","/voix","/urgence","/controle-l0")
$IssuesAutorisees = @("ok","exception","exceededCpu","exceededMemory","exceededResources","canceled","unknown","scriptNotFound","responseStreamDisconnected")
$StatutsAutorises = @(0,101,200,201,204,206,301,302,303,304,307,308,400,401,403,404,405,409,410,413,415,422,429,500,501,502,503,504)
$ClassesAutorisees = @("Error","TypeError","RangeError","ReferenceError","SyntaxError","URIError","EvalError","AggregateError","AbortError","TimeoutError","DOMException")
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
# Champs candidats (format d'export de Workers Logs). Ce sont les seuls noms de champs pouvant apparaitre dans le rapport.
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
function Bloquer([string]$raison) { throw "BLOQUE : $raison" }
# Message d'arret sans contenu : seuls les messages BLOQUE (canoniques) sont affiches ; sinon le seul type d'erreur.
function MessageArret($err) {
  $m = "$($err.Exception.Message)"
  if ($m.StartsWith("BLOQUE : ")) { return $m }
  return ("erreur technique de type " + $err.Exception.GetType().Name)
}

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

function Champ([hashtable]$h, [string]$role, [bool]$compter = $true) {
  foreach ($c in $Candidats[$role]) {
    if ($h.ContainsKey($c) -and $h[$c] -ne "") { if ($compter) { Plus $script:UsageChamps "$role <- $c" }; return $h[$c] }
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

# Libelles canoniques : toute valeur hors liste devient un libelle fixe.
function Route([string]$v) {
  if (-not $v) { return "<sans route>" }
  $s = ($v.Split('|')[0]).Trim()
  if ($s -match '^[A-Z]+\s+(\S+)') { $s = $Matches[1] }
  if ($s -match '://') { try { $s = ([Uri]$s).AbsolutePath } catch { return "<autre>" } }
  $s = ($s -split '\?')[0]
  if ($s -eq "/" -or $s -match '\.(html|js|css|png|svg|ico|json|webmanifest)$') { return "<page ou fichier>" }
  foreach ($r in $RoutesAutorisees) { if ($s -ceq $r) { return $r } }
  if ($s -match '^/agenda(/|$)') { return "/agenda/<...>" }
  return "<autre>"
}
function Issue([string]$v) {
  $s = ($v.Split('|')[0]).Trim()
  if ($s -eq "") { return "<aucune>" }
  foreach ($i in $IssuesAutorisees) { if ($s -ceq $i) { return $i } }
  return "<autre issue>"
}
function Classe([string]$msg) {
  if ($msg -match '\b([A-Za-z]{2,40}(Error|Exception))\b') {
    $c = $Matches[1]
    foreach ($k in $ClassesAutorisees) { if ($c -ceq $k) { return $k } }
    return "<autre classe>"
  }
  return "<aucune>"
}

function Statut([int]$v) {
  if ($StatutsAutorises -contains $v) { return "$v" }
  return "<autre statut>"
}

function ChargerNatif {
  if (-not ("SigmaChemins" -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class SigmaChemins {
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern uint QueryDosDevice(string lpDeviceName, StringBuilder lpTargetPath, int ucchMax);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern uint GetLongPathName(string lpszShortPath, StringBuilder lpszLongPath, int cchBuffer);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern uint GetShortPathName(string lpszLongPath, StringBuilder lpszShortPath, int cchBuffer);
}
'@
  }
}

function EstLien($info) { return (($info.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) }

# Controle d'un chemin : local, lecteur fixe non alias, nom long exact, aucun lien ni jonction sur le chemin et ses parents.
# Renvoie le chemin complet sans separateur final. Les messages d'arret ne contiennent jamais le chemin.
function ControlerChemin([string]$chemin, [string]$genre) {
  if (-not $chemin) { Bloquer "chemin vide" }
  if ($chemin.StartsWith('\\') -or $chemin.StartsWith('//')) { Bloquer "chemin reseau ou de peripherique refuse" }
  # Sous Windows PowerShell 5.1 (.NET Framework), GetFullPath developpe deja les noms courts : la detection d'alias
  # se fait donc sur le chemin TEL QU'IL EST DONNE, avant toute normalisation. Le chemin donne doit etre complet,
  # deja normalise et en noms longs ; sinon il est refuse (nom court, chemin relatif, '.' ou '..', separateurs doubles).
  $brut = $chemin
  if ($brut.Length -gt 3) { $brut = $brut.TrimEnd('\') }
  if ($brut -notmatch '^[A-Za-z]:\\') { Bloquer "chemin non local ou relatif refuse : donner le chemin complet" }
  if ($brut.Contains('/') -or $brut.Contains('\\') -or $brut -match '(^|\\)\.{1,2}(\\|$)') { Bloquer "chemin non normalise refuse : donner le chemin complet exact" }
  $plein = [System.IO.Path]::GetFullPath($brut)
  if ($plein.Length -gt 3) { $plein = $plein.TrimEnd('\') }
  if (-not [string]::Equals($brut, $plein, [System.StringComparison]::OrdinalIgnoreCase)) { Bloquer "alias de nom (nom court) ou chemin non normalise refuse : donner le chemin complet exact" }
  $lecteur = New-Object System.IO.DriveInfo($plein.Substring(0, 1))
  if ($lecteur.DriveType -ne [System.IO.DriveType]::Fixed) { Bloquer "lecteur non local (reseau, amovible, virtuel ou optique) refuse" }
  ChargerNatif
  $sb = New-Object System.Text.StringBuilder 1024
  if ([SigmaChemins]::QueryDosDevice($plein.Substring(0, 2), $sb, 1024) -eq 0) { Bloquer "impossible de verifier la nature du lecteur" }
  if (-not $sb.ToString().StartsWith("\Device\Harddisk", [System.StringComparison]::OrdinalIgnoreCase)) { Bloquer "lecteur alias (subst) ou non local refuse" }
  $sbl = New-Object System.Text.StringBuilder 32768
  $n = [SigmaChemins]::GetLongPathName($brut, $sbl, 32768)
  if ($n -eq 0 -or $n -ge 32768) { Bloquer "chemin introuvable" }
  $long = $sbl.ToString(); if ($long.Length -gt 3) { $long = $long.TrimEnd('\') }
  $plein = $brut
  if (-not [string]::Equals($long, $brut, [System.StringComparison]::OrdinalIgnoreCase)) { Bloquer "alias de nom (nom court) refuse : donner le chemin complet exact" }
  if ($genre -eq "Fichier") { $item = New-Object System.IO.FileInfo($plein); $parent = $item.Directory }
  else { $item = New-Object System.IO.DirectoryInfo($plein); $parent = $item.Parent }
  if (-not $item.Exists) { Bloquer "chemin introuvable ou de mauvaise nature" }
  if (EstLien $item) { Bloquer "lien symbolique ou jonction refuse" }
  while ($null -ne $parent) { if (EstLien $parent) { Bloquer "lien symbolique ou jonction refuse sur un dossier parent" }; $parent = $parent.Parent }
  return $plein
}

function ResoudreFichier([string]$dossier, [string]$nom) {
  if (-not $nom -or $nom -match '[\\/:*?"<>|]' -or $nom -eq '.' -or $nom -eq '..') { Bloquer "nom de fichier invalide (sans dossier ni caractere special)" }
  $dossierResolu = ControlerChemin $dossier "Dossier"
  $chemin = $dossierResolu + '\' + $nom
  if (-not (Test-Path -LiteralPath $chemin -PathType Leaf)) { Bloquer "un fichier attendu est absent" }
  [void](ControlerChemin $chemin "Fichier")
  $f = Get-Item -LiteralPath $chemin
  if ($f.DirectoryName.TrimEnd('\') -ne $dossierResolu) { Bloquer "un fichier n'est pas directement dans son dossier" }
  return $f
}

function ControlerParametres($jours, $attendus, $exclus) {
  if (@($jours).Count -ne 2 -or $jours[0] -cne $JoursProdImposes[0] -or $jours[1] -cne $JoursProdImposes[1]) { Bloquer "jours PROD imposes : 2026-12-06 puis 2026-12-10" }
  if (@($attendus).Count -ne 2 -or $attendus[0] -ne $AttendusProdImposes[0] -or $attendus[1] -ne $AttendusProdImposes[1]) { Bloquer "compteurs Cloudflare imposes : 432 puis 711" }
  if (@($exclus).Count -ne 1) { Bloquer "l'export partiel attendu doit etre exclu (exactement 1 fichier exclu, dans le dossier PROD)" }
}

function DateValide([string]$j) {
  $dd = [DateTime]::MinValue
  return [DateTime]::TryParseExact($j, 'yyyy-MM-dd', $Inv, [System.Globalization.DateTimeStyles]::None, [ref]$dd)
}

function ChargerFichier($f, [string]$env, [string]$libelle) {
  $brut = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
  $donnees = LireJson $brut
  $evts = @($donnees)
  if ($evts.Count -eq 1 -and $evts[0] -is [System.Management.Automation.PSCustomObject]) {
    foreach ($p in $evts[0].PSObject.Properties) { if ($p.Value -is [System.Array]) { $evts = @($p.Value); break } }
  } elseif ($evts.Count -eq 1 -and $evts[0] -is [System.Collections.IDictionary]) {
    foreach ($k in $evts[0].Keys) { $v = $evts[0][$k]; if ($v -is [System.Collections.IList] -and -not ($v -is [string])) { $evts = @($v); break } }
  }
  $liste = New-Object System.Collections.Generic.List[object]
  $minD = $null; $maxD = $null; $nChamps = @{}
  foreach ($e in $evts) {
    $h = @{}
    Aplatir $e "" $h
    foreach ($k in $h.Keys) { $nChamps[$k] = 1 }
    $h["__env"] = $env; $h["__libelle"] = $libelle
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
    $liste.Add($h)
  }
  return @{ Libelle = $libelle; Env = $env; Taille = $f.Length; Sha = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash; N = $liste.Count; Min = $minD; Max = $maxD; NbChamps = $nChamps.Count; Evenements = $liste }
}

function Analyser($fichiers) {
  $r = @{ Brut = 0; Doublons = 0; SansDate = 0; Requetes = 0; Journaux = 0; Cron = 0; Erreurs = 0; WorkerAbsent = 0; WorkerInattendu = 0
          ParJourUtc = @{}; ParJourParis = @{}; Routes = @{}; MotifsParJourUtc = @{}; Issues = @{}
          ListeErreurs = New-Object System.Collections.Generic.List[object] }
  $vus = @{}
  foreach ($fi in $fichiers) {
    foreach ($h in $fi.Evenements) {
      $r.Brut++
      # Identite du Worker controlee sur CHAQUE evenement, avant tout dedoublonnage.
      $s = "$(Champ $h 'script')"
      if ($s -eq "") { $r.WorkerAbsent++ }
      elseif (($h["__env"] -eq "TEST" -and $s -cne $WorkerTest) -or ($h["__env"] -eq "PROD" -and $s -cne $WorkerProd)) { $r.WorkerInattendu++ }
      if ($vus.ContainsKey($h["__cle"])) { $r.Doublons++; continue }
      $vus[$h["__cle"]] = 1
      $d = $h["__date"]
      if (-not $d) { $r.SansDate++; continue }
      $jourUtc = $d.UtcDateTime.ToString("yyyy-MM-dd")
      Plus $r.ParJourParis ((Paris $d).ToString("yyyy-MM-dd"))
      $type = "$(Champ $h 'type')"; $evt = "$(Champ $h 'evt')"; $chemin = "$(Champ $h 'chemin')"
      $methode = "$(Champ $h 'methode')"; $statut = "$(Champ $h 'statut')"; $issue = Issue "$(Champ $h 'issue')"; $niveau = "$(Champ $h 'niveau')"
      $msg = "$(Champ $h 'message')"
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
      if ($estInvocation) { Plus $r.Issues $issue }
      # Un meme evenement peut correspondre a plusieurs motifs : chaque motif est compte, mais "echec API" ne compte l'evenement qu'une fois.
      $api = $false
      foreach ($m in $Motifs.Keys) { if ($msg -match $Motifs[$m]) { Plus $r.MotifsParJourUtc[$jourUtc] $m; if ($MotifsApi -contains $m) { $api = $true } } }
      if ($api) { Plus $j "echec_api" }
      $sc = 0; [void][int]::TryParse(($statut.Split('|')[0]).Trim(), [ref]$sc)
      $estErreur = ($estInvocation -and $issue -ne "ok" -and $issue -ne "<aucune>") -or ($sc -ge 500) -or ($niveau -match '(?i)^error')
      if ($estErreur) {
        $r.Erreurs++; Plus $j "erreurs"
        $motif = "<aucun motif connu>"; foreach ($m in $Motifs.Keys) { if ($msg -match $Motifs[$m]) { $motif = $m; break } }
        $genre = "ligne de journal"; if ($estCron) { $genre = "cron" } elseif ($estRequete) { $genre = "requete" }
        $r.ListeErreurs.Add(@{ Utc = $d.UtcDateTime.ToString("yyyy-MM-dd HH:mm:ss"); Paris = (Paris $d).ToString("yyyy-MM-dd HH:mm:ss"); Genre = $genre; Route = $route; Statut = (Statut $sc); Issue = $issue; Classe = (Classe $msg); Motif = $motif; Fichier = $h["__libelle"] })
      }
    }
  }
  return $r
}

function JourSelon($d, [string]$fuseau) { if ($fuseau -eq "Paris") { return (Paris $d).ToString("yyyy-MM-dd") } return $d.UtcDateTime.ToString("yyyy-MM-dd") }

function ControlerComptages($r, [string]$nom) {
  $dedup = $r.Brut - $r.Doublons
  if ($r.SansDate -gt 0) { Bloquer "evenements sans date ($nom) : analyse non exploitable" }
  if ($r.WorkerAbsent -gt 0) { Bloquer "evenements sans identite de Worker ($nom)" }
  if ($r.Requetes + $r.Cron + $r.Journaux -ne $dedup) { Bloquer "incoherence de comptage ($nom) : categories" }
  $s = 0; foreach ($k in $r.ParJourUtc.Keys) { $s += (Lire $r.ParJourUtc[$k] "evenements") }
  if ($s -ne $dedup) { Bloquer "incoherence de comptage ($nom) : jours UTC" }
  $s = 0; foreach ($k in $r.ParJourParis.Keys) { $s += $r.ParJourParis[$k] }
  if ($s -ne $dedup) { Bloquer "incoherence de comptage ($nom) : jours de Paris" }
}

function Verifier($test, $prod, $jours, $attendus, $periodes, [string]$fuseau) {
  if (@($test).Count -ne 4) { Bloquer "il faut exactement 4 fichiers TEST" }
  if (@($prod).Count -ne 2) { Bloquer "il faut exactement 2 fichiers PROD complets" }
  if (@($jours).Count -ne 2) { Bloquer "il faut 2 jours PROD" }
  foreach ($j in $jours) { if (-not (DateValide $j)) { Bloquer "jour PROD invalide (aaaa-mm-jj)" } }
  if ($jours[0] -eq $jours[1]) { Bloquer "les 2 jours PROD doivent etre distincts" }
  # Chaque evenement, doublon compris : Worker exact obligatoire, date obligatoire.
  foreach ($f in @($test) + @($prod)) {
    if ($f.N -le 0) { Bloquer "fichier sans evenement ($($f.Libelle))" }
    $attendu = $WorkerProd; if ($f.Env -eq "TEST") { $attendu = $WorkerTest }
    foreach ($h in $f.Evenements) {
      $s = "$(Champ $h 'script' $false)"
      if ($s -eq "") { Bloquer "evenement sans identite de Worker ($($f.Libelle))" }
      if ($s -cne $attendu) { Bloquer "evenement d'un autre Worker que celui attendu ($($f.Libelle))" }
      if (-not $h["__date"]) { Bloquer "evenement sans date ($($f.Libelle)) : analyse non exploitable" }
    }
  }
  if (@($periodes).Count -ne 4) { Bloquer "il faut une periode par fichier TEST (4 periodes)" }
  if (@($attendus).Count -ne 2) { Bloquer "il faut les 2 compteurs Cloudflare des fichiers PROD" }
  foreach ($a in $attendus) { if ($a -le 0) { Bloquer "compteur Cloudflare invalide" } }
  for ($i = 0; $i -lt 4; $i++) {
    if ($periodes[$i] -notmatch '^(\d{4}-\d{2}-\d{2})/(\d{4}-\d{2}-\d{2})$') { Bloquer "periode TEST mal ecrite (aaaa-mm-jj/aaaa-mm-jj)" }
    $deb = $Matches[1]; $fin = $Matches[2]
    if (-not (DateValide $deb) -or -not (DateValide $fin)) { Bloquer "periode TEST invalide" }
    if ($deb -gt $fin) { Bloquer "periode TEST inversee" }
    foreach ($h in $test[$i].Evenements) {
      if ($h["__date"]) { $jr = JourSelon $h["__date"] $fuseau; if ($jr -lt $deb -or $jr -gt $fin) { Bloquer "le fichier $($test[$i].Libelle) contient des evenements hors de sa periode" } }
    }
    $test[$i].Periode = "$deb au $fin ($fuseau)"
  }
  $empreintes = @{}
  foreach ($f in @($test) + @($prod)) { if ($empreintes.ContainsKey($f.Sha)) { Bloquer "deux fichiers identiques (meme empreinte)" }; $empreintes[$f.Sha] = 1 }
  foreach ($x in $script:Exclus) { if ($empreintes.ContainsKey($x.Sha)) { Bloquer "un fichier exclu est identique a un fichier compte" } }
  for ($i = 0; $i -lt $prod.Count; $i++) {
    $jour = $jours[$i]
    foreach ($h in $prod[$i].Evenements) { if ($h["__date"] -and $h["__date"].UtcDateTime.ToString("yyyy-MM-dd") -ne $jour) { Bloquer "le fichier $($prod[$i].Libelle) contient des evenements hors de son jour UTC" } }
    $prod[$i].Ecart = $prod[$i].N - $attendus[$i]
    $prod[$i].Periode = "$jour (UTC)"
  }
}

function Rapport($test, $prod, $jours) {
  foreach ($f in $prod) { if (-not $f.ContainsKey("Ecart")) { Bloquer "compteur Cloudflare non verifie : lancer Verifier avant Rapport" } }
  $rt = Analyser $test
  $rp = Analyser $prod
  if ($rt.WorkerInattendu -gt 0) { Bloquer "des evenements TEST viennent d'un autre Worker que celui attendu" }
  if ($rp.WorkerInattendu -gt 0) { Bloquer "des evenements PROD viennent d'un autre Worker que celui attendu" }
  ControlerComptages $rt "TEST"
  ControlerComptages $rp "PROD"
  $L = New-Object System.Collections.Generic.List[string]
  $L.Add("RAPPORT D'ANALYSE LOCALE - JOURNAUX CLOUDFLARE - VERSION 6")
  $L.Add("Genere le $(Get-Date -Format 'yyyy-MM-dd HH:mm') (heure du poste). Libelles canoniques, nombres, dates et empreintes uniquement.")
  $L.Add("Jours en UTC (comme la console Anthropic), heures de Paris a cote.")
  $L.Add("")
  $L.Add("=== Fichiers comptes ===")
  foreach ($f in @($test) + @($prod)) {
    $L.Add(("  {0} : {1} evenements bruts ; {2} octets ; {3} noms de champs distincts ; SHA-256 {4}" -f $f.Libelle, $f.N, $f.Taille, $f.NbChamps, $f.Sha))
    if ($f.Min) {
      $L.Add(("     premier {0} UTC ({1} Paris) ; dernier {2} UTC ({3} Paris)" -f $f.Min.UtcDateTime.ToString('yyyy-MM-dd HH:mm'), (Paris $f.Min).ToString('yyyy-MM-dd HH:mm'), $f.Max.UtcDateTime.ToString('yyyy-MM-dd HH:mm'), (Paris $f.Max).ToString('yyyy-MM-dd HH:mm')))
      if ($f.Max.UtcDateTime -lt $f.Max.UtcDateTime.Date.AddHours(23)) { $L.Add("     a noter : dernier evenement avant 23 h UTC (couverture de fin de journee a verifier)") }
    }
    if ($f.ContainsKey("Periode")) { $L.Add("     periode verifiee : " + $f.Periode) }
    if ($f.ContainsKey("Ecart")) {
      if ($f.Ecart -eq 0) { $L.Add("     compteur Cloudflare : CONFORME (egalite du nombre BRUT d'evenements uniquement ; ne prouve ni l'exhaustivite ni l'absence de doublons)") } else { $L.Add(("     compteur Cloudflare : NON CONFORME (ecart de {0}) ; aucune conclusion possible sur ce fichier" -f $f.Ecart)) }
    }
  }
  $L.Add("=== Fichiers exclus (exports partiels, jamais comptes) ===")
  if ($script:Exclus.Count -eq 0) { $L.Add("  aucun") }
  foreach ($x in $script:Exclus) { $L.Add(("  {0} : {1} octets ; SHA-256 {2}" -f $x.Libelle, $x.Taille, $x.Sha)) }
  $L.Add("")
  foreach ($bloc in @(@{ Nom = "SIGMA-TEST"; R = $rt }, @{ Nom = "SIGMA-PROD"; R = $rp })) {
    $r = $bloc.R
    $L.Add("=== Synthese $($bloc.Nom) ===")
    $L.Add(("  bruts {0} ; doublons ecartes {1} ; dedoublonnes {2} ; sans date {3} ; Worker non indique {4}" -f $r.Brut, $r.Doublons, ($r.Brut - $r.Doublons), $r.SansDate, $r.WorkerAbsent))
    $L.Add(("  requetes {0} ; cron {1} ; lignes de journal {2} ; erreurs {3}" -f $r.Requetes, $r.Cron, $r.Journaux, $r.Erreurs))
    foreach ($jr in ($r.ParJourUtc.Keys | Sort-Object)) {
      $x = $r.ParJourUtc[$jr]
      $L.Add(("  {0} UTC : evenements {1} ; requetes {2} ; cron {3} ; tentatives assistant {4} ; briefing {5} ; analytique {6} ; erreurs {7}" -f $jr, (Lire $x "evenements"), (Lire $x "requetes"), (Lire $x "cron"), (Lire $x "tentative_assistant"), (Lire $x "tentative_briefing"), (Lire $x "tentative_analytique"), (Lire $x "erreurs")))
      $mo = $r.MotifsParJourUtc[$jr]
      if ($mo.Count -gt 0) { $L.Add("     motifs : " + (($mo.Keys | Sort-Object | ForEach-Object { "$_=$($mo[$_])" }) -join " ; ")) }
      $occ = 0; foreach ($m in $MotifsApi) { $occ += (Lire $mo $m) }
      $L.Add(("     motifs API : {0} occurrences ; {1} evenements API distincts" -f $occ, (Lire $x "echec_api")))
    }
    $L.Add("  Par jour de Paris : " + (($r.ParJourParis.Keys | Sort-Object | ForEach-Object { "$_=$($r.ParJourParis[$_])" }) -join " ; "))
    $L.Add("  Routes : " + (($r.Routes.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { "$($_.Name)=$($_.Value)" }) -join " ; "))
    $L.Add("  Issues : " + (($r.Issues.GetEnumerator() | Sort-Object Name | ForEach-Object { "$($_.Name)=$($_.Value)" }) -join " ; "))
    $L.Add("")
  }
  $L.Add("=== Jours disjoints (jours UTC, evenements dedoublonnes) ===")
  $L.Add("  Jour       | Env  | requetes | cron | tent. assistant | tent. briefing | tent. analytique | redac. par regles | echecs API | erreurs")
  $nonConformes = 0
  for ($ij = 0; $ij -lt @($jours).Count; $ij++) {
    $jour = $jours[$ij]
    foreach ($bloc in @(@{ Nom = "TEST"; R = $rt }, @{ Nom = "PROD"; R = $rp })) {
      $x = $bloc.R.ParJourUtc[$jour]; $mo = $bloc.R.MotifsParJourUtc[$jour]
      $api = Lire $x "echec_api"
      # Un fichier PROD dont le compteur Cloudflare n'est pas egal est exclu des conclusions comparatives.
      if ($bloc.Nom -eq "PROD" -and $prod[$ij].Ecart -ne 0) {
        $nonConformes++
        $L.Add(("  {0} | {1} | NON EXPLOITABLE : compteur Cloudflare non conforme ({2}), aucune valeur comparee" -f $jour, $bloc.Nom, $prod[$ij].Libelle))
        continue
      }
      $L.Add(("  {0} | {1} | {2,8} | {3,4} | {4,15} | {5,14} | {6,16} | {7,17} | {8,10} | {9}" -f $jour, $bloc.Nom, (Lire $x "requetes"), (Lire $x "cron"), (Lire $x "tentative_assistant"), (Lire $x "tentative_briefing"), (Lire $x "tentative_analytique"), (Lire $mo "redaction_par_regles"), $api, (Lire $x "erreurs")))
    }
  }
  if ($nonConformes -gt 0) { $L.Add("  CONCLUSION COMPARATIVE IMPOSSIBLE : au moins un fichier PROD n'est pas conforme a son compteur Cloudflare.") }
  else { $L.Add("  Conclusion comparative possible sur ces jours (sous les reserves ci-dessous).") }
  $L.Add("  Cron = declenchement programme : il n'appelle l'IA que si le programme est actif.")
  $L.Add("  Tentatives = requetes susceptibles d'appeler l'IA. Appels CONFIRMES : non determinables ici, a lire dans la console Anthropic (unites par cle et par heure UTC).")
  $L.Add("  Limites des motifs : ils ne reconnaissent que les messages ecrits par le code de SIGMA (versions main et e6e97c2), dans leur formulation exacte.")
  $L.Add("  L'absence d'un motif ne prouve pas l'absence de l'evenement ; un message tronque ou reformule n'est pas reconnu.")
  $L.Add("  Un meme evenement peut correspondre a plusieurs motifs : les compteurs de motifs ne s'additionnent pas.")
  $L.Add("  Colonne echecs API = evenements (et non motifs) portant au moins un motif d'echec API, chacun compte une seule fois.")
  $L.Add("  Tent. analytique = requetes vers /analytique et /analytique/pdf (hors OPTIONS).")
  $L.Add("  Rappel : la concordance des jours disjoints est un indice fort, pas une preuve certaine si les journaux sont incomplets ou si un autre programme utilise ces cles.")
  $L.Add("")
  $L.Add("=== Erreurs de SIGMA-PROD (libelles canoniques seulement) ===")
  if ($rp.ListeErreurs.Count -eq 0) { $L.Add("  aucune") }
  foreach ($e in $rp.ListeErreurs) { $L.Add(("  {0} UTC ({1} Paris) ; {2} ; {3} ; route {4} ; statut {5} ; issue {6} ; classe {7} ; motif {8}" -f $e.Utc, $e.Paris, $e.Fichier, $e.Genre, $e.Route, $e.Statut, $e.Issue, $e.Classe, $e.Motif)) }
  $L.Add("")
  $L.Add("=== Champs utilises (role <- champ candidat : nombre de lectures) ===")
  foreach ($u in ($script:UsageChamps.GetEnumerator() | Sort-Object Name)) { $L.Add(("  {0} : {1}" -f $u.Name, $u.Value)) }
  $L.Add("")
  $L.Add("Fin du rapport. Relire avant toute transmission.")
  return @{ Lignes = $L; RT = $rt; RP = $rp }
}

# Controle de sortie : refuse tout rapport contenant une adresse, un lien, un motif de cle ou une longue chaine opaque.
function ControleSortie($lignes) {
  $suspects = New-Object System.Collections.Generic.List[string]
  $n = 0
  foreach ($l in $lignes) {
    $n++
    if ($l -match '@') { $suspects.Add("ligne $n : caractere @") }
    if ($l -match '(?i)https?://|www\.') { $suspects.Add("ligne $n : lien") }
    if ($l -match '(?i)sk-ant|api[_-]?key|bearer|secret|token') { $suspects.Add("ligne $n : motif de cle") }
    $reste = $l -replace 'SHA-256 [0-9A-F]{64}', ''
    if ($reste -match '[A-Za-z0-9+/_=-]{32,}') { $suspects.Add("ligne $n : chaine opaque longue") }
  }
  return $suspects
}

# Creation exclusive et atomique : echoue si le fichier existe deja.
function EcrireRapport([string]$chemin, $lignes) {
  $suspects = ControleSortie $lignes
  if ($suspects.Count -gt 0) { Bloquer ("controle de sortie : " + ($suspects -join " ; ")) }
  $fs = $null
  try { $fs = [System.IO.File]::Open($chemin, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None) }
  catch [System.IO.IOException] { Bloquer "le rapport existe deja ; il n'est jamais ecrase" }
  try {
    $w = New-Object System.IO.StreamWriter($fs, (New-Object System.Text.UTF8Encoding($false)))
    foreach ($l in $lignes) { $w.WriteLine($l) }
    $w.Flush()
  } finally { $fs.Dispose() }
}

function EcrireJson([string]$chemin, $objets) { [System.IO.File]::WriteAllText($chemin, (ConvertTo-Json -InputObject @($objets) -Depth 20), (New-Object System.Text.UTF8Encoding($false))) }

function Evt([string]$id, [string]$iso, [string]$script, [string]$type, [string]$evt, [string]$chemin, [string]$methode, [int]$statut, [string]$issue, [string]$niveau, [string]$message, $extra) {
  $md = New-Object PSObject -Property ([ordered]@{ id = $id; type = $type; level = $niveau; message = $message })
  if ($type -eq "cf-worker-event") {
    $req = New-Object PSObject -Property ([ordered]@{ path = $chemin; method = $methode })
    $rep = New-Object PSObject -Property ([ordered]@{ status = $statut })
    $ev = New-Object PSObject -Property ([ordered]@{ request = $req; response = $rep })
    $wk = New-Object PSObject -Property ([ordered]@{ scriptName = $script; eventType = $evt; outcome = $issue; event = $ev })
  } else { $wk = New-Object PSObject -Property ([ordered]@{ scriptName = $script }) }
  $o = New-Object PSObject
  if ($iso -ne "") { $o | Add-Member -NotePropertyName "timestamp" -NotePropertyValue ([DateTimeOffset]::Parse($iso, $Inv).ToUnixTimeMilliseconds()) }
  $o | Add-Member -NotePropertyName '$metadata' -NotePropertyValue $md
  $o | Add-Member -NotePropertyName '$workers' -NotePropertyValue $wk
  if ($extra) { foreach ($k in $extra.Keys) { $o | Add-Member -NotePropertyName $k -NotePropertyValue $extra[$k] } }
  return $o
}

$NomMarque = ".proprietaire-sigma-synthetique"

# Effacement qui ne suit jamais un lien ni une jonction (le lien est retire, sa cible n'est pas touchee).
function EffacerSansSuivre([System.IO.DirectoryInfo]$d) {
  foreach ($x in $d.GetFileSystemInfos()) {
    if (EstLien $x) { if ($x -is [System.IO.DirectoryInfo]) { [System.IO.Directory]::Delete($x.FullName, $false) } else { $x.Delete() } }
    elseif ($x -is [System.IO.DirectoryInfo]) { EffacerSansSuivre $x }
    else { $x.Attributes = [System.IO.FileAttributes]::Normal; $x.Delete() }
  }
  $d.Delete($false)
}

# Suppression uniquement d'un dossier que le programme a cree lui-meme et marque de son jeton.
function SupprimerSiPossede([string]$chemin, [string]$jeton, [bool]$cree, [string]$racine) {
  if (-not $cree) { return "non cree par le programme : rien supprime" }
  $plein = [System.IO.Path]::GetFullPath($chemin).TrimEnd('\')
  if (-not $plein.StartsWith($racine + '\', [System.StringComparison]::OrdinalIgnoreCase)) { return "hors du dossier temporaire : rien supprime" }
  if ((Split-Path -Leaf $plein) -notlike "sigma-synthetique-*") { return "nom inattendu : rien supprime" }
  $d = New-Object System.IO.DirectoryInfo($plein)
  if (-not $d.Exists) { return "absent" }
  if (EstLien $d) { return "lien ou jonction : rien supprime" }
  $marque = Join-Path $plein $NomMarque
  if (-not (Test-Path -LiteralPath $marque -PathType Leaf)) { return "marque absente : rien supprime" }
  if ([System.IO.File]::ReadAllText($marque) -cne $jeton) { return "marque differente : rien supprime" }
  EffacerSansSuivre $d
  return "supprime"
}

if ($Test) {
  $racineTemp = $null
  $base = $null
  $jeton = [Guid]::NewGuid().ToString("N") + [Guid]::NewGuid().ToString("N")
  $cree = $false
  $codeSortie = 1
  try {
    # Le dossier temporaire du poste peut etre donne en nom court : il est d'abord converti en nom long, puis controle.
    ChargerNatif
    $sbt = New-Object System.Text.StringBuilder 32768
    if ([SigmaChemins]::GetLongPathName([System.IO.Path]::GetTempPath(), $sbt, 32768) -eq 0) { Bloquer "dossier temporaire introuvable" }
    $racineTemp = ControlerChemin $sbt.ToString() "Dossier"
    $base = $racineTemp + '\' + ("sigma-synthetique-" + [Guid]::NewGuid().ToString("N"))
    # Creation exclusive : New-Item echoue si le dossier existe deja ; la propriete n'est acquise qu'apres succes.
    New-Item -ItemType Directory -Path $base -ErrorAction Stop | Out-Null
    $cree = $true
    [System.IO.File]::WriteAllText((Join-Path $base $NomMarque), $jeton)
    $dt = Join-Path $base "sigma-test"; $dp = Join-Path $base "production"
    New-Item -ItemType Directory -Path $dt | Out-Null
    New-Item -ItemType Directory -Path $dp | Out-Null
    $W = "sigma-test"; $P = "assistant-dashboard-travail"
    $piege = @{ "personne@example.com" = "x"; "jetonSecretAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" = "y" }
    EcrireJson (Join-Path $dt "fichier-test-confidentiel-1.json") @(
      (Evt "t1" "2026-12-06T19:05:00Z" $W "cf-worker-event" "fetch" "/assistant" "POST" 200 "ok" "info" "" $piege),
      (Evt "t2" "2026-12-06T19:06:00Z" $W "cf-worker-event" "fetch" "/briefing" "GET" 200 "ok" "info" "" $null),
      (Evt "t3" "2026-12-06T19:06:01Z" $W "cf-worker" "" "" "" 0 "" "error" "Briefing : redaction par regles - test@example.com" $null),
      (Evt "t4" "2026-12-06T23:30:00Z" $W "cf-worker-event" "fetch" "/secret/zone?mail=a@b.c" "GET" 200 "ok" "info" "" $null),
      (Evt "t4" "2026-12-06T23:30:00Z" $W "cf-worker-event" "fetch" "/secret/zone?mail=a@b.c" "GET" 200 "ok" "info" "" $null))
    EcrireJson (Join-Path $dt "t2.json") @((Evt "t5" "2026-12-07T05:00:00Z" $W "cf-worker-event" "scheduled" "*/5 3-8 * * *" "" 0 "ok" "info" "" $null))
    EcrireJson (Join-Path $dt "t3.json") @((Evt "t6" "2026-12-08T20:55:00Z" $W "cf-worker-event" "fetch" "/assistant" "POST" 200 "ok" "info" "" $null))
    EcrireJson (Join-Path $dt "t4.json") @((Evt "t7" "2026-12-10T10:00:00Z" $W "cf-worker-event" "fetch" "/config" "GET" 200 "ok" "info" "" $null))
    EcrireJson (Join-Path $dp "p06.json") @((Evt "p0" "2026-12-06T10:00:00Z" $P "cf-worker-event" "fetch" "/config" "GET" 200 "ok" "info" "" $null))
    EcrireJson (Join-Path $dp "p10.json") @(
      (Evt "p1" "2026-12-10T05:00:00Z" $P "cf-worker-event" "scheduled" "*/5 3-8 * * *" "" 0 "ok" "info" "" $null),
      (Evt "p2" "2026-12-10T09:00:00Z" $P "cf-worker-event" "fetch" "/assistant" "POST" 200 "ok" "info" "" $null),
      (Evt "p3" "2026-12-10T14:30:00Z" $P "cf-worker-event" "fetch" "/assistant" "POST" 500 "issueSecreteInventee" "error" "MonSecretError: x is undefined (personne@example.com)" $null),
      (Evt "p4" "2026-12-10T14:30:01Z" $P "cf-worker" "" "" "" 0 "" "error" "Erreur de l'API : Limite de debit 429 TypeError" $null))
    EcrireJson (Join-Path $dp "p10-partiel.json") @((Evt "p9" "2026-12-10T09:00:00Z" $P "cf-worker-event" "fetch" "/assistant" "POST" 200 "ok" "info" "" $null))
    EcrireJson (Join-Path $dp "p-mauvais-jour.json") @((Evt "px" "2026-12-11T00:30:00Z" $P "cf-worker-event" "fetch" "/config" "GET" 200 "ok" "info" "" $null))
    EcrireJson (Join-Path $dp "p-doublon-autre-worker.json") @((Evt "p2" "2026-12-10T09:00:00Z" "autre-worker" "cf-worker-event" "fetch" "/assistant" "POST" 200 "ok" "info" "" $null))
    EcrireJson (Join-Path $dp "p-sans-worker.json") @((Evt "pz" "2026-12-10T08:00:00Z" "" "cf-worker-event" "fetch" "/config" "GET" 200 "ok" "info" "" $null))
    EcrireJson (Join-Path $dp "p-sans-date.json") @((Evt "pw" "" $P "cf-worker-event" "fetch" "/config" "GET" 200 "ok" "info" "" $null))
    EcrireJson (Join-Path $dp "p-mauvais-worker.json") @((Evt "py" "2026-12-10T08:00:00Z" "autre-worker" "cf-worker-event" "fetch" "/config" "GET" 200 "ok" "info" "" $null))

    function Charger6([string[]]$nomsProd) {
      $t = @(); $i = 0; foreach ($n in @("fichier-test-confidentiel-1.json", "t2.json", "t3.json", "t4.json")) { $i++; $t += ,(ChargerFichier (ResoudreFichier $dt $n) "TEST" "TEST-$i") }
      $p = @(); $i = 0; foreach ($n in $nomsProd) { $i++; $p += ,(ChargerFichier (ResoudreFichier $dp $n) "PROD" "PROD-$i") }
      return @{ T = $t; P = $p }
    }
    $echecs = New-Object System.Collections.Generic.List[string]
    $partiel = Join-Path $dp "p10-partiel.json"
    $script:Exclus.Add(@{ Libelle = "EXCLU-1"; Taille = (Get-Item -LiteralPath $partiel).Length; Sha = (Get-FileHash -LiteralPath $partiel -Algorithm SHA256).Hash })
    $jours = @("2026-12-06", "2026-12-10")
    $c = Charger6 @("p06.json", "p10.json")
    $periodes = @("2026-12-06/2026-12-06", "2026-12-07/2026-12-07", "2026-12-08/2026-12-08", "2026-12-10/2026-12-10")
    Verifier $c.T $c.P $jours @(1, 4) $periodes "UTC"
    $res = Rapport $c.T $c.P $jours
    $sortieTest = Join-Path $base "rapport-synthetique.txt"
    EcrireRapport $sortieTest $res.Lignes
    $res.Lignes | ForEach-Object { Write-Host $_ }
    $texte = $res.Lignes -join "`n"
    if ($res.RT.Doublons -ne 1) { $echecs.Add("doublons TEST") }
    if ($texte -notmatch 'bruts 8 ; doublons ecartes 1 ; dedoublonnes 7') { $echecs.Add("comptages bruts et dedoublonnes TEST") }
    if ((Lire $res.RT.ParJourUtc["2026-12-06"] "tentative_assistant") -ne 1) { $echecs.Add("tentative assistant TEST du 06") }
    if ((Lire $res.RT.MotifsParJourUtc["2026-12-06"] "redaction_par_regles") -ne 1) { $echecs.Add("redaction par regles TEST du 06") }
    if ((Lire $res.RP.ParJourUtc["2026-12-10"] "cron") -ne 1) { $echecs.Add("cron PROD du 10") }
    if ((Lire $res.RP.ParJourUtc["2026-12-10"] "tentative_assistant") -ne 2) { $echecs.Add("tentatives assistant PROD du 10 (l'export partiel ne doit pas compter)") }
    if ($res.RP.ListeErreurs.Count -ne 2) { $echecs.Add("erreurs PROD") }
    if ($texte -notmatch 'EXCLU-1') { $echecs.Add("export partiel non liste") }
    if (([regex]::Matches($texte, 'compteur Cloudflare : CONFORME \(egalite du nombre BRUT')).Count -ne 2) { $echecs.Add("comparaison aux compteurs") }
    if ($texte -notmatch '<autre issue>') { $echecs.Add("issue hors liste non masquee") }
    if ($texte -notmatch '<autre classe>') { $echecs.Add("classe d'erreur hors liste non masquee") }
    $interdits = @('@', '/secret', 'mail=', 'confidentiel', 'p10-partiel', 'jetonSecret', 'issueSecreteInventee', 'MonSecretError', 'x is undefined', 'debit 429')
    for ($k = 0; $k -lt $interdits.Count; $k++) { if ($texte.Contains($interdits[$k])) { $echecs.Add("fuite dans le rapport : motif interdit numero " + ($k + 1)) } }
    $ok = $false; try { EcrireRapport $sortieTest $res.Lignes } catch { $ok = $true }; if (-not $ok) { $echecs.Add("ecrasement non refuse") }
    $piegeRapport = Join-Path $base "piege.txt"
    $ok = $false; try { EcrireRapport $piegeRapport @("ligne personne@example.com") } catch { $ok = $true }; if (-not $ok -or (Test-Path -LiteralPath $piegeRapport)) { $echecs.Add("controle de sortie") }
    $ok = $false; try { $c2 = Charger6 @("p06.json", "p-mauvais-jour.json"); Verifier $c2.T $c2.P $jours @(1, 1) $periodes "UTC" } catch { $ok = $true }; if (-not $ok) { $echecs.Add("jour UTC incoherent non bloque") }
    $ok = $false; try { $c3 = Charger6 @("p06.json", "p-mauvais-worker.json"); Verifier $c3.T $c3.P $jours @(1, 1) $periodes "UTC"; [void](Rapport $c3.T $c3.P $jours) } catch { $ok = $true }; if (-not $ok) { $echecs.Add("Worker inattendu non bloque") }
    $ok = $false; try { $c4 = Charger6 @("p06.json", "p06.json"); Verifier $c4.T $c4.P @("2026-12-06", "2026-12-06") @(1, 1) $periodes "UTC" } catch { $ok = $true }; if (-not $ok) { $echecs.Add("fichiers identiques non bloques") }
    $ok = $false; try { [void](ResoudreFichier $dp "absent.json") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("fichier absent non bloque") }
    $ok = $false; try { $c5 = Charger6 @("p06.json", "p10.json"); Verifier $c5.T $c5.P $jours @(1, 4) @("2026-12-07/2026-12-07", "2026-12-07/2026-12-07", "2026-12-08/2026-12-08", "2026-12-10/2026-12-10") "UTC" } catch { $ok = $true }; if (-not $ok) { $echecs.Add("periode TEST incoherente non bloquee") }
    $ok = $false; try { $c6 = Charger6 @("p06.json", "p10.json"); Verifier $c6.T $c6.P $jours @(1) $periodes "UTC" } catch { $ok = $true }; if (-not $ok) { $echecs.Add("compteurs Cloudflare manquants non bloques") }
    if ((Statut 418) -ne "<autre statut>") { $echecs.Add("statut hors liste non masque") }
    if ($texte -notmatch 'tent. analytique') { $echecs.Add("colonne analytique absente du tableau") }
    if ($texte -match 'VERSION [12345]\b') { $echecs.Add("reference a une version anterieure") }
    # --- Tests ajoutes en version 5 ---
    if ($res.RP.Brut -ne 5 -or $res.RP.Doublons -ne 0) { $echecs.Add("comptages bruts PROD (l'export partiel ne doit pas compter)") }
    if ((Lire $res.RP.ParJourUtc["2026-12-10"] "echec_api") -ne 1) { $echecs.Add("echec API compte plusieurs fois pour un meme evenement") }
    if ((Lire $res.RP.MotifsParJourUtc["2026-12-10"] "erreur_api") -ne 1 -or (Lire $res.RP.MotifsParJourUtc["2026-12-10"] "limite_debit_api") -ne 1) { $echecs.Add("motifs multiples d'un meme evenement") }
    if ($texte -notmatch 'les compteurs de motifs ne s.additionnent pas') { $echecs.Add("avertissement motifs multiples absent") }
    $ok = $false; try { $c8 = Charger6 @("p06.json", "p-doublon-autre-worker.json"); Verifier $c8.T $c8.P $jours @(1, 1) $periodes "UTC" } catch { $ok = $true }; if (-not $ok) { $echecs.Add("doublon d'un autre Worker non bloque") }
    $ok = $false; try { $c9 = Charger6 @("p06.json", "p-sans-worker.json"); Verifier $c9.T $c9.P $jours @(1, 1) $periodes "UTC" } catch { $ok = $true }; if (-not $ok) { $echecs.Add("Worker absent non bloque") }
    $ok = $false; try { $c10 = Charger6 @("p06.json", "p-sans-date.json"); Verifier $c10.T $c10.P $jours @(1, 1) $periodes "UTC" } catch { $ok = $true }; if (-not $ok) { $echecs.Add("evenement sans date non bloque") }
    $ok = $false; try { $c11 = Charger6 @("p06.json", "p10.json"); Verifier $c11.T $c11.P @("2026-12-10", "2026-12-10") @(1, 4) $periodes "UTC" } catch { $ok = $true }; if (-not $ok) { $echecs.Add("jours PROD non distincts non bloques") }
    $ok = $false; try { $c12 = Charger6 @("p06.json", "p10.json"); Verifier $c12.T $c12.P @("2026-12-06", "2026-02-30") @(1, 4) $periodes "UTC" } catch { $ok = $true }; if (-not $ok) { $echecs.Add("jour PROD invalide non bloque") }
    $ok = $true; try { ControlerParametres @("2026-12-06", "2026-12-10") @(432, 711) @("x.json") } catch { $ok = $false }; if (-not $ok) { $echecs.Add("parametres imposes corrects refuses") }
    $mauvais = @(
      @(@("2026-12-10", "2026-12-06"), @(432, 711), @("x.json")),
      @(@("2026-12-06", "2026-12-07"), @(432, 711), @("x.json")),
      @(@("2026-12-06", "2026-12-10"), @(711, 432), @("x.json")),
      @(@("2026-12-06", "2026-12-10"), @(432, 710), @("x.json")),
      @(@("2026-12-06", "2026-12-10"), @(432, 711), @()))
    foreach ($m in $mauvais) { $ok = $false; try { ControlerParametres $m[0] $m[1] $m[2] } catch { $ok = $true }; if (-not $ok) { $echecs.Add("parametre impose non controle") } }
    $faux = @{ Brut = 3; Doublons = 0; SansDate = 0; WorkerAbsent = 0; Requetes = 1; Cron = 0; Journaux = 1; ParJourUtc = @{ "2026-12-10" = @{ evenements = 2 } }; ParJourParis = @{ "2026-12-10" = 2 } }
    $ok = $false; try { ControlerComptages $faux "essai" } catch { $ok = $true }; if (-not $ok) { $echecs.Add("incoherence de comptage non bloquee") }
    $ok = $false; try { [void](ControlerChemin '\\serveur\partage\journaux' "Dossier") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("chemin reseau non bloque") }
    $ok = $false; try { [void](ControlerChemin '\\?\C:\journaux' "Dossier") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("chemin de peripherique non bloque") }
    $ok = $false; try { [void](ResoudreFichier $dp "..\sigma-test\t2.json") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("nom de fichier avec dossier non bloque") }
    $long = Join-Path $base "dossier-au-nom-tres-long-sigma"
    New-Item -ItemType Directory -Path $long | Out-Null
    $sbc = New-Object System.Text.StringBuilder 32768
    [void][SigmaChemins]::GetShortPathName($long, $sbc, 32768)
    if ($sbc.ToString() -ne "" -and $sbc.ToString() -ne $long) {
      $ok = $false; try { [void](ControlerChemin $sbc.ToString() "Dossier") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("nom court (alias) non bloque") }
      $ok = $false; try { [void](ResoudreFichier $sbc.ToString() "inexistant.json") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("nom court (alias) non bloque via ResoudreFichier") }
    } else { Write-Host "Note : noms courts desactives sur ce volume ; test du nom court non applicable." }
    $ok = $false; try { [void](ControlerChemin ($dp + '\..\production') "Dossier") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("chemin avec .. non bloque") }
    $ok = $false; try { [void](ControlerChemin ($dp + '\.') "Dossier") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("chemin avec . non bloque") }
    $ok = $false; try { [void](ControlerChemin ($dp.Replace('\', '/')) "Dossier") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("chemin avec / non bloque") }
    $ok = $false; try { [void](ControlerChemin "production" "Dossier") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("chemin relatif non bloque") }
    $ok = $true; try { [void](ControlerChemin $dp "Dossier"); [void](ControlerChemin ($dp + '\') "Dossier") } catch { $ok = $false }; if (-not $ok) { $echecs.Add("chemin complet exact refuse a tort") }
    $jonction = Join-Path $base "jonction-vers-production"
    $jonctionCreee = $false
    try { New-Item -ItemType Junction -Path $jonction -Target $dp -ErrorAction Stop | Out-Null; $jonctionCreee = $true } catch { Write-Host "Note : jonction impossible a creer sur ce poste ; test de jonction non realise." }
    if ($jonctionCreee) {
      $ok = $false; try { [void](ResoudreFichier $jonction "p06.json") } catch { $ok = $true }; if (-not $ok) { $echecs.Add("jonction non bloquee") }
      [System.IO.Directory]::Delete($jonction, $false)
      if (-not (Test-Path -LiteralPath (Join-Path $dp "p06.json"))) { $echecs.Add("la cible de la jonction a ete touchee") }
    }
    $leurre = Join-Path $base "sigma-synthetique-leurre"
    New-Item -ItemType Directory -Path $leurre | Out-Null
    [System.IO.File]::WriteAllText((Join-Path $leurre "a-conserver.txt"), "x")
    [void](SupprimerSiPossede $leurre $jeton $true $base)
    [void](SupprimerSiPossede $leurre $jeton $false $base)
    [System.IO.File]::WriteAllText((Join-Path $leurre $NomMarque), "autre-jeton")
    [void](SupprimerSiPossede $leurre $jeton $true $base)
    if (-not (Test-Path -LiteralPath (Join-Path $leurre "a-conserver.txt"))) { $echecs.Add("un dossier non possede a ete supprime") }
    $c7 = Charger6 @("p06.json", "p10.json"); Verifier $c7.T $c7.P $jours @(1, 5) $periodes "UTC"; $r7 = (Rapport $c7.T $c7.P $jours).Lignes -join "`n"
    if ($r7 -notmatch 'NON CONFORME') { $echecs.Add("ecart au compteur Cloudflare non signale") }
    if ($r7 -notmatch '2026-12-10 \| PROD \| NON EXPLOITABLE') { $echecs.Add("fichier non conforme non exclu du tableau comparatif") }
    if ($r7 -notmatch 'CONCLUSION COMPARATIVE IMPOSSIBLE') { $echecs.Add("conclusion comparative non bloquee") }
    if ($texte -notmatch 'Conclusion comparative possible') { $echecs.Add("conclusion comparative absente quand tout est conforme") }
    if ($texte -notmatch 'motifs API : 2 occurrences ; 1 evenements API distincts') { $echecs.Add("occurrences et evenements API non distingues") }
    Write-Host ""
    if ($echecs.Count -eq 0) { Write-Host "TEST SYNTHETIQUE REUSSI."; $codeSortie = 0 }
    else { Write-Host "TEST SYNTHETIQUE EN ECHEC :"; $echecs | ForEach-Object { Write-Host "  - $_" } }
  } catch {
    Write-Host ("TEST SYNTHETIQUE INTERROMPU : " + (MessageArret $_))
    $codeSortie = 1
  } finally {
    if ($cree) {
      $etat = "erreur"
      try { $etat = SupprimerSiPossede $base $jeton $cree $racineTemp } catch { $etat = "erreur" }
      if ($etat -ne "supprime") { Write-Host ("ATTENTION : dossier temporaire non supprime (" + $etat + ")."); $codeSortie = 1 } else { Write-Host "Dossier temporaire supprime." }
    } else { Write-Host "Aucun dossier temporaire cree : rien a supprimer." }
  }
  exit $codeSortie
}

try {
  if (-not $DossierTest -or -not $DossierProd -or -not $Sortie) { Bloquer "indiquer -DossierTest, -DossierProd et -Sortie" }
  if ($FichiersTest.Count -ne 4 -or $FichiersProd.Count -ne 2 -or $JoursProd.Count -ne 2 -or $PeriodesTest.Count -ne 4 -or $AttendusProd.Count -ne 2) { Bloquer "il faut 4 fichiers TEST avec 4 periodes, 2 fichiers PROD avec 2 jours et 2 compteurs Cloudflare" }
  ControlerParametres $JoursProd $AttendusProd $FichiersExclus
  $dT = ControlerChemin $DossierTest "Dossier"; $dP = ControlerChemin $DossierProd "Dossier"
  $oic = [System.StringComparison]::OrdinalIgnoreCase
  if ([string]::Equals($dT, $dP, $oic)) { Bloquer "les dossiers TEST et PROD doivent etre distincts" }
  if ($dT.StartsWith($dP + '\', $oic) -or $dP.StartsWith($dT + '\', $oic)) { Bloquer "un dossier ne doit pas contenir l'autre" }
  $sortiePleine = [System.IO.Path]::GetFullPath($Sortie)
  $dS = ControlerChemin ([System.IO.Path]::GetDirectoryName($sortiePleine)) "Dossier"
  foreach ($dx in @($dT, $dP)) { if ([string]::Equals($dS, $dx, $oic) -or $dS.StartsWith($dx + '\', $oic)) { Bloquer "le rapport doit etre ecrit hors des dossiers d'exports" } }
  $tous = @(@($FichiersTest) + @($FichiersProd) + @($FichiersExclus) | ForEach-Object { "$_".ToLowerInvariant() })
  if (@($tous | Select-Object -Unique).Count -ne $tous.Count) { Bloquer "un meme nom de fichier est donne deux fois" }
  $t = @(); $i = 0; foreach ($n in $FichiersTest) { $i++; $t += ,(ChargerFichier (ResoudreFichier $dT $n) "TEST" "TEST-$i") }
  $p = @(); $i = 0; foreach ($n in $FichiersProd) { $i++; $p += ,(ChargerFichier (ResoudreFichier $dP $n) "PROD" "PROD-$i") }
  $i = 0
  foreach ($n in $FichiersExclus) {
    $i++
    $fx = ResoudreFichier $dP $n
    $script:Exclus.Add(@{ Libelle = "EXCLU-$i"; Taille = $fx.Length; Sha = (Get-FileHash -LiteralPath $fx.FullName -Algorithm SHA256).Hash })
  }
  Verifier $t $p $JoursProd $AttendusProd $PeriodesTest $FuseauPeriodesTest
  $res = Rapport $t $p $JoursProd
  EcrireRapport $sortiePleine $res.Lignes
  $res.Lignes | ForEach-Object { Write-Host $_ }
  Write-Host ""
  Write-Host "Rapport ecrit."
  exit 0
} catch {
  Write-Host ("ANALYSE ARRETEE : " + (MessageArret $_))
  exit 2
}
