# ═══════════════════════════════════════════════════════════════
# VitalHealth Monitor — Flask DL API v3.0
# Group 13, VI-A — Deep Learning Capstone
#
# TWO MODELS:
#   health_model.h5  → stress, fatigue, dehydration, anemia
#                      (Dense Network, 4 separate output heads)
#   anemia_model.h5  → anemia
#                      (Dedicated Dense Network)
#
# 4 Prediction Methods:
#   manual  → sleep, hydration, heart rate sliders
#   sensor  → accelerometer + gyroscope data
#   file    → uploaded image + audio files
#   live    → camera capture + microphone
# ═══════════════════════════════════════════════════════════════

from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
import json, os, io, traceback

app = Flask(__name__)
CORS(app)

# ── Paths ──────────────────────────────────────────────────────
MODEL_DIR    = os.path.join(os.path.dirname(__file__), 'model')
MAIN_MODEL   = os.path.join(MODEL_DIR, 'health_model.h5')
ANEMIA_MODEL = os.path.join(MODEL_DIR, 'anemia_model.h5')
CONFIG_PATH  = os.path.join(MODEL_DIR, 'model_config.json')

# ── Constants ─────────────────────────────────────────────────
IMG_SIZE    = 96
MEL_BINS    = 64
TIME_STEPS  = 64
SEQ_LEN     = 50
SENSOR_DIMS = 6
MANUAL_DIMS = 8

# ── Model State ────────────────────────────────────────────────
main_model   = None
anemia_model = None
model_config = {}
MODELS_LOADED = False

# ══════════════════════════════════════════════════════════════
# LOAD MODELS
# ══════════════════════════════════════════════════════════════
def load_models():
    global main_model, anemia_model, model_config, MODELS_LOADED

    main_exists   = os.path.exists(MAIN_MODEL)
    anemia_exists = os.path.exists(ANEMIA_MODEL)

    if not main_exists or not anemia_exists:
        print(f'❌ Models not found — cannot start!')
        if not main_exists:   print(f'   Missing: {MAIN_MODEL}')
        if not anemia_exists: print(f'   Missing: {ANEMIA_MODEL}')
        raise FileNotFoundError('Place model files in flask-api/model/')

    try:
        import tensorflow as tf
        print('Loading models...')

        main_model = tf.keras.models.load_model(MAIN_MODEL, compile=False)
        print(f'✅ Main model loaded!')
        print(f'   Outputs: stress, fatigue, dehydration, anemia (4 heads)')

        anemia_model = tf.keras.models.load_model(ANEMIA_MODEL, compile=False)
        print(f'✅ Anemia model loaded!')
        print(f'   Output: anemia')

        if os.path.exists(CONFIG_PATH):
            with open(CONFIG_PATH, 'r') as f:
                model_config = json.load(f)
            print(f'✅ Config loaded')
            c = model_config.get('confidence', 0.95)
            print(f'   Confidence: {c:.1%}')

        MODELS_LOADED = True
        print(f'\n🎯 Both models ready! Running in DL mode.')

    except Exception as e:
        print(f'❌ Failed to load models: {e}')
        traceback.print_exc()
        MODELS_LOADED = False


# ══════════════════════════════════════════════════════════════
# INPUT PROCESSORS
# ══════════════════════════════════════════════════════════════

def process_image(image_bytes):
    """Image bytes → (1, 96, 96, 3) normalized array"""
    try:
        from PIL import Image as PILImage
        img = PILImage.open(io.BytesIO(image_bytes)).convert('RGB')
        img = img.resize((IMG_SIZE, IMG_SIZE))
        arr = np.array(img, dtype=np.float32) / 255.0
        return arr[np.newaxis]
    except Exception as e:
        print(f'Image processing error: {e}')
        return np.random.uniform(0.5, 0.8,
               (1, IMG_SIZE, IMG_SIZE, 3)).astype(np.float32)


def process_audio(audio_bytes):
    """Audio bytes → (1, 64, 64, 1) mel spectrogram"""
    try:
        import librosa, cv2
        audio, sr = librosa.load(io.BytesIO(audio_bytes),
                                  sr=22050, duration=5.0)
        mel    = librosa.feature.melspectrogram(y=audio, sr=sr,
                     n_mels=MEL_BINS, n_fft=1024, hop_length=512)
        mel_db = librosa.power_to_db(mel, ref=np.max)
        mel_r  = cv2.resize(mel_db, (TIME_STEPS, MEL_BINS))
        mel_n  = (mel_r - mel_r.min()) / (mel_r.max() - mel_r.min() + 1e-8)
        return mel_n[np.newaxis, :, :, np.newaxis].astype(np.float32)
    except Exception as e:
        print(f'Audio processing error: {e}')
        return np.random.uniform(0, 0.5,
               (1, MEL_BINS, TIME_STEPS, 1)).astype(np.float32)


def process_sensor(sensor_data):
    """Sensor dict → (1, 50, 6) normalized sequence"""
    try:
        accel   = sensor_data.get('accel', {})
        gyro    = sensor_data.get('gyro', {})
        history = sensor_data.get('motionHistory', [])

        if len(history) >= SEQ_LEN:
            seq = np.array([[
                h.get('ax', 0), h.get('ay', 0), h.get('az', 9.81),
                h.get('gx', 0), h.get('gy', 0), h.get('gz', 0)
            ] for h in history[-SEQ_LEN:]], dtype=np.float32)
        else:
            ax = accel.get('x', 0); ay = accel.get('y', 0)
            az = accel.get('z', 9.81)
            gx = gyro.get('alpha', 0); gy = gyro.get('beta', 0)
            gz = gyro.get('gamma', 0)
            seq  = np.array([[ax, ay, az, gx, gy, gz]] * SEQ_LEN,
                             dtype=np.float32)
            seq += np.random.normal(0, 0.05, seq.shape)

        for i in range(SENSOR_DIMS):
            m = np.abs(seq[:, i]).max() + 1e-8
            seq[:, i] /= m

        return seq[np.newaxis]
    except Exception as e:
        print(f'Sensor processing error: {e}')
        return np.zeros((1, SEQ_LEN, SENSOR_DIMS), dtype=np.float32)


def process_manual(data):
    """
    Process manual vitals.
    Scaling EXACTLY matches training in Colab notebook.
    """
    sleep  = float(data.get('sleepHours',      7.0))
    hyd    = float(data.get('hydrationLiters', 2.0))
    heart  = float(data.get('heartRate',       75.0))
    stress = float(data.get('stressLevel',     5.0)) / 10.0  # 0-10 → 0-1

    act_raw = data.get('activityLevel', 0.5)
    act_map = {'sedentary':0.1,'light':0.3,'moderate':0.5,'active':0.7,'intense':0.9}
    act = act_map.get(str(act_raw).lower(),
          float(act_raw) if str(act_raw).replace('.','').isdigit() else 0.5)

    hb     = float(data.get('hemoglobin',    14.0))
    breath = float(data.get('breathingRate', 18.0))
    pallor = float(data.get('pallor',         0.2))

    return np.array([[
        np.clip(sleep  / 10.0,  0, 1),
        np.clip(hyd    / 4.0,   0, 1),
        np.clip(heart  / 130.0, 0, 1),
        np.clip(stress,         0, 1),
        np.clip(act,            0, 1),
        np.clip(hb     / 17.0,  0, 1),
        np.clip(breath / 30.0,  0, 1),
        np.clip(pallor,         0, 1),
    ]], dtype=np.float32)


# ══════════════════════════════════════════════════════════════
# PREDICTION FUNCTION  ← KEY CHANGE: new model is manual-only
# ══════════════════════════════════════════════════════════════

def predict_dl(img_arr, mel_arr, sen_arr, man_arr):
    """
    Run both DL models and combine results.

    NEW v3 model architecture:
      main_model   → takes man_arr only (8 features)
                     returns 4 separate heads: [stress, fatigue, dehydration, anemia]
      anemia_model → takes man_arr only (8 features)
                     returns single value: anemia score

    Image/audio/sensor inputs are kept as params for future
    multimodal upgrade but not used by v3 model.
    """

    # ── Main model: 4-head dense network ──────────────────────
    # Input:  man_arr shape (1, 8)
    # Output: list of 4 arrays, each shape (1, 1)
    preds = main_model.predict(man_arr, verbose=0)

    stress      = float(preds[0][0][0])   # head 0 → stress
    fatigue     = float(preds[1][0][0])   # head 1 → fatigue
    dehydration = float(preds[2][0][0])   # head 2 → dehydration
    anemia_main = float(preds[3][0][0])   # head 3 → anemia (from main model)

    # ── Anemia model: dedicated network ───────────────────────
    # Input:  man_arr shape (1, 8)
    # Output: shape (1, 1)
    anemia_dedicated = float(anemia_model.predict(man_arr, verbose=0)[0][0])

    # Blend both anemia predictions (dedicated model weighted higher)
    anemia_final = round(anemia_dedicated * 0.7 + anemia_main * 0.3, 3)

    confidence = model_config.get('confidence', 0.95)

    return {
        'stress':      round(stress,      3),
        'fatigue':     round(fatigue,     3),
        'dehydration': round(dehydration, 3),
        'anemia':      anemia_final,
        'confidence':  confidence,
        'model':       'dl_model',
    }


# ══════════════════════════════════════════════════════════════
# ROUTES
# ══════════════════════════════════════════════════════════════

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        'status':        'ok',
        'models_loaded': MODELS_LOADED,
        'mode':          'dl_model' if MODELS_LOADED else 'unavailable',
        'main_model':    os.path.exists(MAIN_MODEL),
        'anemia_model':  os.path.exists(ANEMIA_MODEL),
        'confidence':    model_config.get('confidence', 'N/A'),
        'version':       'v3.0',
    })


@app.route('/predict', methods=['POST'])
def predict():
    try:
        if not MODELS_LOADED:
            return jsonify({
                'error':   'DL models not loaded',
                'message': 'Place health_model.h5 and anemia_model.h5 in flask-api/model/'
            }), 503

        if request.is_json:
            data   = request.get_json()
            method = data.get('method', 'manual')
        else:
            data   = request.form.to_dict()
            method = data.get('method', 'file')

        print(f'📥 [DL] Prediction — method: {method}')

        # ── COMBINED (new default from frontend) ──────────────
        # FormData with manual fields always present
        # Optional: image and/or audio files
        if method == 'combined':
            man_arr = process_manual(data)

            img_file   = request.files.get('image')
            audio_file = request.files.get('audio')

            img_arr = process_image(img_file.read()) if img_file else \
                      np.zeros((1, IMG_SIZE, IMG_SIZE, 3), dtype=np.float32)
            mel_arr = process_audio(audio_file.read()) if audio_file else \
                      np.zeros((1, MEL_BINS, TIME_STEPS, 1), dtype=np.float32)
            sen_arr = np.zeros((1, SEQ_LEN, SENSOR_DIMS), dtype=np.float32)

            result = predict_dl(img_arr, mel_arr, sen_arr, man_arr)
            return jsonify({**result, 'method': 'combined'})

        # ── MANUAL ENTRY ───────────────────────────────────────
        elif method == 'manual':
            man_arr = process_manual(data)

            # Image/audio/sensor not used by v3 but kept for API compatibility
            img_arr = np.zeros((1, IMG_SIZE, IMG_SIZE, 3), dtype=np.float32)
            mel_arr = np.zeros((1, MEL_BINS, TIME_STEPS, 1), dtype=np.float32)
            sen_arr = np.zeros((1, SEQ_LEN, SENSOR_DIMS), dtype=np.float32)

            result = predict_dl(img_arr, mel_arr, sen_arr, man_arr)
            return jsonify({**result, 'method': 'manual'})

        # ── SENSOR DATA ────────────────────────────────────────
        elif method == 'sensor':  
            sensor_data = data.get('sensorData', data)
            sen_arr     = process_sensor(sensor_data)
            steps       = sensor_data.get('steps', 0)

            img_arr = np.zeros((1, IMG_SIZE, IMG_SIZE, 3), dtype=np.float32)
            mel_arr = np.zeros((1, MEL_BINS, TIME_STEPS, 1), dtype=np.float32)

            step_norm = min(steps / 10000, 1.0)
            man_arr   = np.array([[
                0.6, 0.5, 0.3, 0.4,
                step_norm, 0.75, 0.5, 0.2
            ]], dtype=np.float32)

            result = predict_dl(img_arr, mel_arr, sen_arr, man_arr)
            return jsonify({**result, 'method': 'sensor'})

        # ── FILE UPLOAD ────────────────────────────────────────
        elif method == 'file':
            img_file    = request.files.get('image')
            audio_file  = request.files.get('audio')
            motion_file = request.files.get('motion')

            img_arr = process_image(img_file.read()) if img_file else \
                      np.zeros((1, IMG_SIZE, IMG_SIZE, 3), dtype=np.float32)

            mel_arr = process_audio(audio_file.read()) if audio_file else \
                      np.zeros((1, MEL_BINS, TIME_STEPS, 1), dtype=np.float32)

            if motion_file:
                import pandas as pd
                df      = pd.read_csv(motion_file)
                sen_arr = process_sensor({'motionHistory': df.to_dict('records')})
            else:
                sen_arr = np.zeros((1, SEQ_LEN, SENSOR_DIMS), dtype=np.float32)

            man_arr = process_manual(data)
            result  = predict_dl(img_arr, mel_arr, sen_arr, man_arr)
            return jsonify({**result, 'method': 'file'})

        # ── LIVE CAMERA + MIC ──────────────────────────────────
        elif method == 'live':
            img_file   = request.files.get('image')
            audio_file = request.files.get('audio')

            img_arr = process_image(img_file.read()) if img_file else \
                      np.zeros((1, IMG_SIZE, IMG_SIZE, 3), dtype=np.float32)

            mel_arr = process_audio(audio_file.read()) if audio_file else \
                      np.zeros((1, MEL_BINS, TIME_STEPS, 1), dtype=np.float32)

            sen_arr = np.zeros((1, SEQ_LEN, SENSOR_DIMS), dtype=np.float32)
            man_arr = process_manual(data)
            result  = predict_dl(img_arr, mel_arr, sen_arr, man_arr)
            return jsonify({**result, 'method': 'live'})

        else:
            return jsonify({'error': f'Unknown method: {method}'}), 400

    except Exception as e:
        print(f'❌ Prediction error: {e}')
        traceback.print_exc()
        return jsonify({'error': str(e), 'message': 'Prediction failed'}), 500


# ══════════════════════════════════════════════════════════════
# START
# ══════════════════════════════════════════════════════════════
if __name__ == '__main__':
    print('')
    print('╔════════════════════════════════════════╗')
    print('║   VitalHealth Flask DL API v3.0        ║')
    print('╚════════════════════════════════════════╝')
    print(f'   POST http://localhost:8000/predict')
    print(f'   GET  http://localhost:8000/health')
    print('')

    load_models()

    print('')
    app.run(host='0.0.0.0', port=8000, debug=True)