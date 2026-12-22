"""Gera o APK sem dependências Maven. Execute com Python 3.10+, Android SDK 35 e JDK 17+."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from zipfile import ZipFile, ZIP_DEFLATED
import os,sys,shutil,secrets,hashlib
root = Path(__file__).resolve().parent
android = root/'android'
local = root.parent
priv = local/'privado'
priv.mkdir(exist_ok=True)
sdk = Path(os.environ.get('ANDROID_HOME') or Path.home()/'AppData/Local/Android/Sdk')
java = Path(os.environ.get('JAVA_HOME') or 'C:/Program Files/JetBrains/PyCharm 2026.2.1/jbr')/'bin'
tools = sdk/'build-tools'/'35.0.1'
def invoke(*args):
    run([str(x) for x in args],check=True)
def exe(path):
    return str(path)+('.exe' if os.name=='nt' else '')
jvm = exe(java/'java')
key = priv/'trilha-release.p12'
secret = priv/'assinatura.txt'
if not key.exists():
    if secret.exists():raise RuntimeError("Chave de assinatura ausente. Restaure o arquivo p12.")
    secret.write_text(secrets.token_urlsafe(36),encoding='ascii')
    invoke(exe(java/'keytool'),'-genkeypair','-keystore',key,'-storetype','PKCS12','-storepass:file',secret,
           '-alias','trilha','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=Trilha Android, O=Trilha, C=BR')
with TemporaryDirectory(prefix='trilha-apk-') as name:
    out=Path(name)
    lib=out/'android.jar'
    shutil.copyfile(sdk/'platforms/android-35/android.jar',lib)
    assets=out/'assets'
    assets.mkdir()
    for a in ['app.js','index.html','styles.css','serra.svg','rotina.json']:
        shutil.copyfile(android/'assets'/a,assets/a)
    shutil.copytree(android/'src',out/'src')
    shutil.copytree(android/'res',out/'res')
    shutil.copyfile(android/'AndroidManifest.xml',out/'AndroidManifest.xml')
    aapt=exe(tools/'aapt2')
    invoke(aapt,'compile','--dir',out/'res','-o',out/'res.zip')
    invoke(aapt,'link','--manifest',out/'AndroidManifest.xml','-I',lib,'--min-sdk-version','26','--target-sdk-version','35',
           '--java',out/'src','-A',assets,'-o',out/'base.apk',out/'res.zip')
    classes=out/'classes'
    classes.mkdir()
    invoke(exe(java/'javac'),'-proc:none','-encoding','UTF-8','-source','8','-target','8','-Xlint:-options','-bootclasspath',
           os.pathsep.join([str(lib),str(tools/'core-lambda-stubs.jar')]),'-d',classes,*sorted((out/'src').rglob('*.java')))
    invoke(jvm,'-Xmx384m','-cp',tools/'lib/d8.jar','com.android.tools.r8.D8','--release','--min-api','26','--lib',lib,
           '--output',out,*sorted(classes.rglob('*.class')))
    with ZipFile(out/'base.apk','a') as z:z.write(out/'classes.dex','classes.dex',compress_type=ZIP_DEFLATED)
    invoke(exe(tools/'zipalign'),'-f','4',out/'base.apk',out/'aligned.apk')
    signer=[jvm,'-jar',tools/'lib/apksigner.jar']
    invoke(*signer,'sign','--ks',key,'--ks-key-alias','trilha','--ks-pass','file:'+str(secret),'--v4-signing-enabled','false',
           '--out',out/'Trilha.apk',out/'aligned.apk')
    invoke(*signer,'verify','--verbose',out/'Trilha.apk')
    invoke(exe(tools/'zipalign'),'-c','4',out/'Trilha.apk')
    result=local/'Trilha.apk'
    shutil.copyfile(out/'Trilha.apk',result)
    print(result.name,result.stat().st_size,hashlib.sha256(result.read_bytes()).hexdigest())
