"""Package tested runtime files only. Keep profiles and all test data local."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
from hashlib import sha256
import json

root = Path(__file__).resolve().parent
app = root / "index.html"
guide = root / "guide.html"
sources = [*root.glob("*/app.js"), *root.glob("*/style.css"), *root.glob("*.css"),
           *root.glob("*.js"), root / "build.cjs", root / "departments.json", root / "windows/panel.css"]


def require(test, label):
    if not test:
        raise ValueError(label)


def results(name):
    file = root / "tmp" / (name + ".json")
    require(file.stat().st_mtime_ns >= app.stat().st_mtime_ns, f"Rerun {name} after build")
    return json.loads(file.read_text(encoding="utf8"))


def validate():
    require(all(p.stat().st_mtime_ns <= app.stat().st_mtime_ns for p in sources), "Rebuild index.html")
    require(all(guide.stat().st_mtime_ns >= (root / p).stat().st_mtime_ns
                for p in ("guide.cjs", "departments.json")), "Rebuild guide.html")
    suite = results("suite")
    require(len(suite) >= 28 and all(r[0] == 0 and r[1] > 0 and not any(r[2:]) for r in suite.values()), "Module tests")
    smoke = results("smoke")
    require(len(smoke["results"]) >= 148 and not smoke["errs"], "Smoke")
    flows = results("flows")
    require(flows["checks"] >= 82 and not flows["issues"], "Flows")
    journey = results("journey")
    require(len(journey["stats"]) == 4 and not journey["err"], "Homework")
    room = results("classroom-results")
    require(len(room["runs"]) == 4 and not room["errors"], "Classroom")
    consent = results("consent")
    require(not consent["issues"] and consent["regrant"] == "identical work", "Consent")
    store = results("storage-results")
    require(all(store["flags"].values()) and all(store["protection"].values()) and
            store["corruptBackupRejected"] and store["unique"] == 1, "Storage")
    recovery = results("recovery-results")
    require(recovery["undo"] == recovery["newProfile"] == "all rows" and
            recovery["staleRestore"] == recovery["malformed"] == "rejected", "Recovery")
    folder = results("folder-results")
    require(folder["actualFiles"] == 5 and all(folder[k] for k in
            ("unchangedSkipped", "permissionDenied", "readbackMismatch", "roleSwitchStops", "stopButton")), "Folder")
    print("Module tests:", sum(v[1] for v in suite.values()), "Screens:", len(smoke["results"]))
    drill = results("drive-loss")
    require(not drill["problems"] and drill["totals"] == dict(versions=3, photos=3, pending=1, grades=2, xp=[10, 10]), "Closed-browser recovery")
    cold = results("drive-loss14")
    report = cold["full"]
    modules = {item[0] for item in json.loads((root / "departments.json").read_text(encoding="utf8"))}
    require(cold["app"] == sha256(app.read_bytes()).hexdigest() and not cold["problems"], "Recovery build mismatch")
    require(len(modules) == 14 and set(report["modules"]) == modules and
            all(m["count"] > 0 and len(m["digest"]) == 64 for m in report["modules"].values()), "Missing modules")
    require(report["work"] == dict(xp=20, photos=4, grades=3, reviews=3) and
            "14 module scenarios verified on a new profile" in cold["states"], "Incomplete recovery")


def package():
    validate()
    message = """Распакуйте весь архив. В папке modules откройте index.html двойным щелчком в Chrome или Edge.
Для проверки двух ролей откройте этот же файл во второй вкладке того же профиля.
Порядок действий при потере диска описан в файле «Памятка преподавателю.html». Сам архив не устанавливает задачу Windows.
Для сравнения функций и затрат откройте modules/guide.html. Результаты испытаний приведены в modules/Проверки.md.
Отдельный опыт «Две ветви» находится в modules/lab/bench.html. Он не записывает результаты в базу.
В корне архива находится предыдущий прототип курса. Его хранилище отделено от хранилища модулей.
Перенос HTML не переносит работы. До смены профиля скачайте копию в кабинете преподавателя через «Состав платформы» → «Резервные копии».
Файлы копий не зашифрованы. Используйте только вымышленные данные.
"""
    files = {
        "index.html": (root.parent / "index.html").read_bytes(),
        "modules/index.html": app.read_bytes(),
        "modules/guide.html": guide.read_bytes(),
        "modules/lab/bench.html": (root / "lab/bench.html").read_bytes(),
        "modules/Проверки.md": (root / "Проверки.md").read_bytes(),
        "Памятка преподавателю.html": (root / "windows/howto.html").read_bytes(),
        "Начните здесь.txt": message.encode("utf-8-sig"),
    }
    target = root / "DDPHYS-offline.zip"
    temp = root / "tmp" / "DDPHYS-offline.new.zip"
    with ZipFile(temp, "w", compression=ZIP_DEFLATED) as z:
        for name, body in files.items():
            z.writestr(name, body)
    with ZipFile(temp) as z:
        require(z.testzip() is None and z.namelist() == list(files), "ZIP integrity")
        require(all(z.read(k) == v for k, v in files.items()), "Runtime verification")
    temp.replace(target)
    print(target.name, len(files), "files", target.stat().st_size, "bytes")


if __name__ == "__main__":
    package()
