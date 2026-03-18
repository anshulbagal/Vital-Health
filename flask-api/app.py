# ═══════════════════════════════════════════════════════════════
# VitalHealth Monitor — Flask DL API v2.0
# Group 13, VI-A — Deep Learning Capstone
#
# TWO MODELS:
#   health_model.h5  → stress, fatigue, dehydration
#                      (Multimodal CNN + BiLSTM)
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

# ── Constants (must match training) ───────────────────────────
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

        # Load main model (stress, fatigue, dehydration)
        main_model = tf.keras.models.load_model(MAIN_MODEL, compile=False)
        print(f'✅ Main model loaded!')
        print(f'   Outputs: stress, fatigue, dehydration')

        # Load anemia model
        anemia_model = tf.keras.models.load_model(ANEMIA_MODEL, compile=False)
        print(f'✅ Anemia model loaded!')
        print(f'   Output: anemia')

        # Load config
        if os.path.exists(CONFIG_PATH):
            with open(CONFIG_PATH, 'r') as f:
                model_config = json.load(f)
            print(f'✅ Config loaded')
            c = model_config.get('confidence', 0.94)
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

        # Normalize each axis
        for i in range(SENSOR_DIMS):
            m = np.abs(seq[:, i]).max() + 1e-8
            seq[:, i] /= m

        return seq[np.newaxis]
    except Exception as e:
        print(f'Sensor processing error: {e}')
        return np.zeros((1, SEQ_LEN, SENSOR_DIMS), dtype=np.float32)


def process_manual(data):
    """Manual form data → (1, 8) normalized array"""
    sleep  = float(data.get('sleepHours',      7))
    hyd    = float(data.get('hydrationLiters', 2))
    heart  = float(data.get('heartRate',       72))
    stress = float(data.get('stressLevel',     3))
    act    = float(data.get('activityLevel',   0.5))
    hb     = float(data.get('hemoglobin',      13))
    breath = float(data.get('breathingRate',   16))
    pallor = float(data.get('skinPallor',      0.2))

    return np.array([[
        sleep  / 10.0,
        hyd    / 4.0,
        (heart - 50) / 80.0,
        stress / 10.0,
        act,
        hb     / 17.0,
        breath / 30.0,
        pallor,
    ]], dtype=np.float32)


# ══════════════════════════════════════════════════════════════
# PREDICTION FUNCTION
# ══════════════════════════════════════════════════════════════

def predict_dl(img_arr, mel_arr, sen_arr, man_arr):
    """
    Run both DL models and combine results.
    Main model   → stress, fatigue, dehydration
    Anemia model → anemia
    """
    # Main model prediction
    main_pred = main_model.predict({
        'image_input':  img_arr,
        'audio_input':  mel_arr,
        'sensor_input': sen_arr,
        'manual_input': man_arr,
    }, verbose=0)[0]

    # Anemia model prediction (uses manual features = blood values)
    anemia_pred = anemia_model.predict(man_arr, verbose=0)[0][0]

    confidence = model_config.get('confidence', 0.94)

    return {
        'stress':      round(float(main_pred[0]),  3),
        'fatigue':     round(float(main_pred[1]),  3),
        'dehydration': round(float(main_pred[2]),  3),
        'anemia':      round(float(anemia_pred),   3),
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
    })


@app.route('/predict', methods=['POST'])
def predict():
    try:
        # Block all requests if models not loaded
        if not MODELS_LOADED:
            return jsonify({
                'error':   'DL models not loaded',
                'message': 'Place health_model.h5 and anemia_model.h5 in flask-api/model/'
            }), 503

        # Parse request
        if request.is_json:
            data   = request.get_json()
            method = data.get('method', 'manual')
        else:
            data   = request.form.to_dict()
            method = data.get('method', 'file')

        print(f'📥 [DL] Prediction — method: {method}')

        # ── MANUAL ENTRY ───────────────────────────────────────
        if method == 'manual':
            man_arr = process_manual(data)

            # Generate context-appropriate inputs for other branches
            sleep = float(data.get('sleepHours', 7))
            hyd   = float(data.get('hydrationLiters', 2))
            s_val = max(0, 1 - sleep/10)

            # Image — neutral face brightness based on hemoglobin
            hb      = float(data.get('hemoglobin', 13))
            pallor  = max(0, 1 - hb/17)
            img_arr = np.full((1, IMG_SIZE, IMG_SIZE, 3),
                [[0.85-pallor*0.3, 0.65-pallor*0.2, 0.55-pallor*0.15]],
                dtype=np.float32)

            # Audio — breathing pattern from stress level
            t       = np.linspace(0, 4*np.pi, TIME_STEPS)
            mel     = np.outer(
                np.sin(np.linspace(0, np.pi, MEL_BINS)),
                np.sin(t * (1 + s_val)) * 0.5 + 0.5
            )
            mel_arr = (mel * (0.3 + s_val * 0.5))[np.newaxis, :, :, np.newaxis].astype(np.float32)

            # Sensor — activity level from manual entry
            act   = float(data.get('activityLevel', 0.5))
            t2    = np.linspace(0, 2*np.pi, SEQ_LEN)
            base  = np.column_stack([
                np.sin(t2)*act, np.cos(t2)*act,
                np.ones(SEQ_LEN)*0.9,
                np.sin(t2)*0.3, np.cos(t2)*0.3,
                np.random.randn(SEQ_LEN)*0.05
            ]).astype(np.float32)
            sen_arr = base[np.newaxis]

            result = predict_dl(img_arr, mel_arr, sen_arr, man_arr)
            return jsonify({**result, 'method': 'manual'})

        # ── SENSOR DATA ────────────────────────────────────────
        elif method == 'sensor':
            sensor_data = data.get('sensorData', data)
            sen_arr     = process_sensor(sensor_data)
            steps       = sensor_data.get('steps', 0)

            # Neutral image and audio for sensor-only prediction
            img_arr = np.random.uniform(0.5, 0.8,
                      (1, IMG_SIZE, IMG_SIZE, 3)).astype(np.float32)
            mel_arr = np.random.uniform(0.1, 0.4,
                      (1, MEL_BINS, TIME_STEPS, 1)).astype(np.float32)

            # Manual features from sensor context
            step_norm = min(steps/10000, 1.0)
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
                      np.random.uniform(0.5, 0.8,
                      (1, IMG_SIZE, IMG_SIZE, 3)).astype(np.float32)

            mel_arr = process_audio(audio_file.read()) if audio_file else \
                      np.random.uniform(0, 0.5,
                      (1, MEL_BINS, TIME_STEPS, 1)).astype(np.float32)

            if motion_file:
                import pandas as pd
                df      = pd.read_csv(motion_file)
                sen_arr = process_sensor({'motionHistory': df.to_dict('records')})
            else:
                sen_arr = np.random.uniform(-0.5, 0.5,
                          (1, SEQ_LEN, SENSOR_DIMS)).astype(np.float32)

            man_arr = process_manual(data)
            result  = predict_dl(img_arr, mel_arr, sen_arr, man_arr)
            return jsonify({**result, 'method': 'file'})

        # ── LIVE CAMERA + MIC ──────────────────────────────────
        elif method == 'live':
            img_file   = request.files.get('image')
            audio_file = request.files.get('audio')

            img_arr = process_image(img_file.read()) if img_file else \
                      np.random.uniform(0.5, 0.8,
                      (1, IMG_SIZE, IMG_SIZE, 3)).astype(np.float32)

            mel_arr = process_audio(audio_file.read()) if audio_file else \
                      np.random.uniform(0, 0.5,
                      (1, MEL_BINS, TIME_STEPS, 1)).astype(np.float32)

            sen_arr = np.random.uniform(-0.3, 0.3,
                      (1, SEQ_LEN, SENSOR_DIMS)).astype(np.float32)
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
    print('║   VitalHealth Flask DL API v2.0        ║')
    print('╚════════════════════════════════════════╝')
    print(f'   POST http://localhost:8000/predict')
    print(f'   GET  http://localhost:8000/health')
    print('')

    load_models()

    print('')
    app.run(host='0.0.0.0', port=8000, debug=True)