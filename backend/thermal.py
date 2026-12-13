"""Read macOS thermal pressure without requiring a sensor utility."""

import ctypes
from functools import lru_cache
import sys


class ThermalLimitError(RuntimeError):
    pass


@lru_cache(maxsize=1)
def _reader():
    foundation = ctypes.CDLL('/System/Library/Frameworks/Foundation.framework/Foundation')
    objc = ctypes.CDLL('/usr/lib/libobjc.A.dylib')
    objc.objc_getClass.argtypes = [ctypes.c_char_p]
    objc.objc_getClass.restype = ctypes.c_void_p
    objc.sel_registerName.argtypes = [ctypes.c_char_p]
    objc.sel_registerName.restype = ctypes.c_void_p
    pointer = ctypes.CFUNCTYPE(ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p)(('objc_msgSend', objc))
    integer = ctypes.CFUNCTYPE(ctypes.c_long, ctypes.c_void_p, ctypes.c_void_p)(('objc_msgSend', objc))
    info = pointer(objc.objc_getClass(b'NSProcessInfo'), objc.sel_registerName(b'processInfo'))
    selector = objc.sel_registerName(b'thermalState')
    return foundation, objc, integer, info, selector


def thermal_state():
    if sys.platform != 'darwin':
        return None
    foundation, objc, integer, info, selector = _reader()
    return int(integer(info, selector))


def check_laptop_heat():
    state = thermal_state()
    if state is not None and state >= 2:
        raise ThermalLimitError('Ranking paused while the laptop cools down.')

